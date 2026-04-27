const crypto = require('crypto');
const env = require('../config/env');

function generateOtpCode(length = 6) {
  const min = 10 ** (length - 1);
  const max = 10 ** length;
  return crypto.randomInt(min, max).toString();
}

function hashOtpCode(code) {
  return crypto
    .createHmac('sha256', env.otpHashSecret)
    .update(String(code))
    .digest('hex');
}

module.exports = {
  generateOtpCode,
  hashOtpCode
};
