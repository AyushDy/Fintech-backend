const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const { createAccessToken } = require('../../lib/jwt');
const { sendOtpMessage } = require('../../config/mailer');
const { ApiError } = require('../../utils/apiError');
const { asyncHandler } = require('../../utils/asyncHandler');
const { generateOtpCode, hashOtpCode } = require('../../utils/otp');

const otpPurposeSchema = z.enum(['REGISTER', 'LOGIN', 'PASSWORD_RESET', 'TRANSACTION']);

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9]{8,15}$/)
      .optional(),
    password: z.string().min(8).max(128)
  })
  .refine((data) => data.email || data.phone, {
    message: 'Either email or phone is required',
    path: ['email']
  });

const loginSchema = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(8).max(128)
});

const resendSchema = z.object({
  identifier: z.string().trim().min(3),
  purpose: otpPurposeSchema
});

const verifySchema = z.object({
  identifier: z.string().trim().min(3),
  purpose: otpPurposeSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/)
});

function normalizeIdentifier(identifier) {
  const value = identifier.trim();
  if (value.includes('@')) {
    return value.toLowerCase();
  }
  return value;
}

function identifierToQuery(identifier) {
  if (identifier.includes('@')) {
    return { email: identifier.toLowerCase() };
  }
  return { phone: identifier };
}

async function issueOtpToUser({ user, purpose, identifier }) {
  const target = normalizeIdentifier(identifier || user.email || user.phone || '');

  if (!target) {
    throw new ApiError(400, 'User has no valid email or phone to receive OTP');
  }

  const channel = target.includes('@') ? 'EMAIL' : 'PHONE';
  const otpCode = generateOtpCode(6);

  await prisma.otpCode.create({
    data: {
      userId: user.id,
      purpose,
      channel,
      target,
      codeHash: hashOtpCode(otpCode),
      expiresAt: new Date(Date.now() + env.otpTtlMinutes * 60 * 1000)
    }
  });

  await sendOtpMessage({
    to: target,
    code: otpCode,
    purpose,
    channel
  });

  return otpCode;
}

const register = asyncHandler(async (req, res) => {
  const parsed = registerSchema.parse(req.body);
  const email = parsed.email ? parsed.email.toLowerCase() : undefined;
  const phone = parsed.phone;

  const orConditions = [];
  if (email) {
    orConditions.push({ email });
  }
  if (phone) {
    orConditions.push({ phone });
  }

  if (orConditions.length === 0) {
    throw new ApiError(400, 'Either email or phone is required');
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: orConditions
    }
  });

  if (existingUser) {
    throw new ApiError(409, 'User already exists with provided identifier');
  }

  const passwordHash = await bcrypt.hash(parsed.password, env.bcryptSaltRounds);

  const user = await prisma.user.create({
    data: {
      fullName: parsed.fullName,
      email,
      phone,
      passwordHash,
      isVerified: false
    }
  });

  const otpCode = await issueOtpToUser({
    user,
    purpose: 'REGISTER',
    identifier: email || phone
  });

  res.status(201).json({
    message: 'Registration successful. OTP sent for verification.',
    userId: user.id,
    otpCode: env.showOtpInResponse ? otpCode : undefined
  });
});

const login = asyncHandler(async (req, res) => {
  const parsed = loginSchema.parse(req.body);
  const identifier = normalizeIdentifier(parsed.identifier);
  const where = identifierToQuery(identifier);

  const user = await prisma.user.findFirst({ where });

  if (!user) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const isPasswordValid = await bcrypt.compare(parsed.password, user.passwordHash);

  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const otpCode = await issueOtpToUser({
    user,
    purpose: 'LOGIN',
    identifier
  });

  res.json({
    message: 'OTP sent for login verification.',
    otpCode: env.showOtpInResponse ? otpCode : undefined
  });
});

const resendOtp = asyncHandler(async (req, res) => {
  const parsed = resendSchema.parse(req.body);
  const identifier = normalizeIdentifier(parsed.identifier);
  const where = identifierToQuery(identifier);

  const user = await prisma.user.findFirst({ where });

  if (!user) {
    throw new ApiError(404, 'User not found for provided identifier');
  }

  if (parsed.purpose === 'REGISTER' && user.isVerified) {
    throw new ApiError(400, 'Account is already verified');
  }

  const otpCode = await issueOtpToUser({
    user,
    purpose: parsed.purpose,
    identifier
  });

  res.json({
    message: 'OTP resent successfully.',
    otpCode: env.showOtpInResponse ? otpCode : undefined
  });
});

const verifyOtp = asyncHandler(async (req, res) => {
  const parsed = verifySchema.parse(req.body);
  const identifier = normalizeIdentifier(parsed.identifier);
  const where = identifierToQuery(identifier);

  const user = await prisma.user.findFirst({ where });

  if (!user) {
    throw new ApiError(404, 'User not found for provided identifier');
  }

  const otpRecord = await prisma.otpCode.findFirst({
    where: {
      userId: user.id,
      purpose: parsed.purpose,
      target: identifier,
      consumedAt: null
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  if (!otpRecord) {
    throw new ApiError(404, 'No active OTP found');
  }

  if (otpRecord.attempts >= 5) {
    throw new ApiError(429, 'OTP attempt limit exceeded. Request a new code.');
  }

  if (otpRecord.expiresAt < new Date()) {
    throw new ApiError(400, 'OTP expired. Request a new code.');
  }

  if (otpRecord.codeHash !== hashOtpCode(parsed.code)) {
    await prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: {
        attempts: {
          increment: 1
        }
      }
    });

    throw new ApiError(400, 'Invalid OTP code');
  }

  await prisma.otpCode.update({
    where: { id: otpRecord.id },
    data: {
      consumedAt: new Date()
    }
  });

  if (parsed.purpose === 'REGISTER' && !user.isVerified) {
    await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true }
    });
  }

  const freshUser = await prisma.user.findUnique({
    where: { id: user.id }
  });

  const accessToken = createAccessToken({
    sub: user.id,
    email: user.email || undefined,
    phone: user.phone || undefined
  });

  res.json({
    message: 'OTP verified successfully.',
    accessToken,
    user: {
      id: freshUser.id,
      fullName: freshUser.fullName,
      email: freshUser.email,
      phone: freshUser.phone,
      isVerified: freshUser.isVerified
    }
  });
});

module.exports = {
  register,
  login,
  resendOtp,
  verifyOtp
};
