const crypto = require('crypto');
const { z } = require('zod');
const prisma = require('../../config/prisma');
const { encryptSensitiveText } = require('../../lib/encryption');
const { ApiError } = require('../../utils/apiError');
const { asyncHandler } = require('../../utils/asyncHandler');
const { onlyDigits, isValidLuhn, detectCardBrand } = require('../../utils/card');

const currentYear = new Date().getFullYear();

const createCardSchema = z.object({
  cardNumber: z.string().min(12).max(25),
  expiryMonth: z.coerce.number().int().min(1).max(12),
  expiryYear: z.coerce.number().int().min(currentYear).max(currentYear + 25),
  cardholderName: z.string().trim().min(2).max(120).optional(),
  isDefault: z.boolean().optional()
});

const cardIdParamsSchema = z.object({
  cardId: z.string().uuid()
});

const createIdentitySchema = z.object({
  type: z.enum(['NATIONAL_ID', 'PASSPORT', 'IQAMA', 'DRIVING_LICENSE', 'OTHER']),
  documentNumber: z.string().trim().min(4).max(128),
  issuingCountry: z.string().trim().min(2).max(3).optional(),
  expiryDate: z.string().datetime().optional()
});

const createPaymentIntentSchema = z.object({
  amountMinor: z.coerce.number().int().positive(),
  currency: z.string().trim().length(3).default('SAR'),
  method: z.enum(['CARD', 'STC_PAY', 'BANK_TRANSFER']),
  cardId: z.string().uuid().optional(),
  description: z.string().trim().max(255).optional(),
  metadata: z.record(z.string(), z.any()).optional()
});

const updatePaymentStatusSchema = z.object({
  status: z.enum(['PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELED'])
});

const paymentIntentParamsSchema = z.object({
  paymentIntentId: z.string().uuid()
});

const createCard = asyncHandler(async (req, res) => {
  const parsed = createCardSchema.parse(req.body);
  const cardNumber = onlyDigits(parsed.cardNumber);

  if (!isValidLuhn(cardNumber)) {
    throw new ApiError(400, 'Invalid card number');
  }

  const now = new Date();
  const thisMonth = now.getMonth() + 1;
  const thisYear = now.getFullYear();

  if (parsed.expiryYear === thisYear && parsed.expiryMonth < thisMonth) {
    throw new ApiError(400, 'Card is already expired');
  }

  if (parsed.isDefault) {
    await prisma.storedCard.updateMany({
      where: {
        userId: req.auth.userId,
        isDefault: true
      },
      data: {
        isDefault: false
      }
    });
  }

  const brand = detectCardBrand(cardNumber);
  const createdCard = await prisma.storedCard.create({
    data: {
      userId: req.auth.userId,
      brand,
      cardholderName: parsed.cardholderName,
      last4: cardNumber.slice(-4),
      binFirst6: cardNumber.slice(0, 6),
      expiryMonth: parsed.expiryMonth,
      expiryYear: parsed.expiryYear,
      panEncrypted: encryptSensitiveText(cardNumber),
      isDefault: Boolean(parsed.isDefault)
    },
    select: {
      id: true,
      brand: true,
      cardholderName: true,
      last4: true,
      expiryMonth: true,
      expiryYear: true,
      isDefault: true,
      createdAt: true
    }
  });

  res.status(201).json({
    message: 'Card stored securely.',
    card: createdCard
  });
});

const listCards = asyncHandler(async (req, res) => {
  const cards = await prisma.storedCard.findMany({
    where: {
      userId: req.auth.userId
    },
    orderBy: {
      createdAt: 'desc'
    },
    select: {
      id: true,
      brand: true,
      cardholderName: true,
      last4: true,
      expiryMonth: true,
      expiryYear: true,
      isDefault: true,
      createdAt: true
    }
  });

  res.json({ cards });
});

const deleteCard = asyncHandler(async (req, res) => {
  const params = cardIdParamsSchema.parse(req.params);

  const card = await prisma.storedCard.findFirst({
    where: {
      id: params.cardId,
      userId: req.auth.userId
    }
  });

  if (!card) {
    throw new ApiError(404, 'Card not found');
  }

  await prisma.storedCard.delete({
    where: {
      id: card.id
    }
  });

  res.status(204).send();
});

const createIdentity = asyncHandler(async (req, res) => {
  const parsed = createIdentitySchema.parse(req.body);

  const identity = await prisma.identityDocument.create({
    data: {
      userId: req.auth.userId,
      type: parsed.type,
      documentNumberEncrypted: encryptSensitiveText(parsed.documentNumber),
      issuingCountry: parsed.issuingCountry ? parsed.issuingCountry.toUpperCase() : null,
      expiryDate: parsed.expiryDate ? new Date(parsed.expiryDate) : null
    },
    select: {
      id: true,
      type: true,
      issuingCountry: true,
      expiryDate: true,
      verified: true,
      createdAt: true
    }
  });

  res.status(201).json({
    message: 'Identity document stored securely.',
    identity
  });
});

const listIdentities = asyncHandler(async (req, res) => {
  const identities = await prisma.identityDocument.findMany({
    where: {
      userId: req.auth.userId
    },
    orderBy: {
      createdAt: 'desc'
    },
    select: {
      id: true,
      type: true,
      issuingCountry: true,
      expiryDate: true,
      verified: true,
      createdAt: true,
      updatedAt: true
    }
  });

  res.json({ identities });
});

const createPaymentIntent = asyncHandler(async (req, res) => {
  const parsed = createPaymentIntentSchema.parse(req.body);

  if (parsed.method === 'CARD' && !parsed.cardId) {
    throw new ApiError(400, 'cardId is required for CARD payment method');
  }

  if (parsed.method !== 'CARD' && parsed.cardId) {
    throw new ApiError(400, 'cardId is only allowed when method is CARD');
  }

  if (parsed.cardId) {
    const card = await prisma.storedCard.findFirst({
      where: {
        id: parsed.cardId,
        userId: req.auth.userId
      }
    });

    if (!card) {
      throw new ApiError(404, 'Stored card not found');
    }
  }

  const paymentIntent = await prisma.paymentIntent.create({
    data: {
      userId: req.auth.userId,
      storedCardId: parsed.cardId || null,
      amountMinor: parsed.amountMinor,
      currency: parsed.currency.toUpperCase(),
      method: parsed.method,
      status: 'PENDING',
      description: parsed.description,
      metadata: parsed.metadata,
      externalRef: `LOCAL_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`
    }
  });

  res.status(201).json({
    message: 'Payment intent created.',
    paymentIntent
  });
});

const updatePaymentIntentStatus = asyncHandler(async (req, res) => {
  const params = paymentIntentParamsSchema.parse(req.params);
  const parsed = updatePaymentStatusSchema.parse(req.body);

  const updateResult = await prisma.paymentIntent.updateMany({
    where: {
      id: params.paymentIntentId,
      userId: req.auth.userId
    },
    data: {
      status: parsed.status
    }
  });

  if (updateResult.count === 0) {
    throw new ApiError(404, 'Payment intent not found');
  }

  const paymentIntent = await prisma.paymentIntent.findUnique({
    where: {
      id: params.paymentIntentId
    }
  });

  res.json({
    message: 'Payment intent status updated.',
    paymentIntent
  });
});

module.exports = {
  createCard,
  listCards,
  deleteCard,
  createIdentity,
  listIdentities,
  createPaymentIntent,
  updatePaymentIntentStatus
};
