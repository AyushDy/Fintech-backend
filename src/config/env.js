const dotenv = require('dotenv');

dotenv.config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  otpHashSecret: process.env.OTP_HASH_SECRET || process.env.JWT_ACCESS_SECRET,
  otpTtlMinutes: Number(process.env.OTP_TTL_MINUTES || 10),
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS || 12),
  cardEncryptionKey: process.env.CARD_ENCRYPTION_KEY,
  showOtpInResponse: process.env.SHOW_OTP_IN_RESPONSE === 'true',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  otpFromEmail: process.env.OTP_FROM_EMAIL || ''
};

const requiredVars = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'CARD_ENCRYPTION_KEY'];
const missingVars = requiredVars.filter((name) => !process.env[name]);

if (missingVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
}

module.exports = env;
