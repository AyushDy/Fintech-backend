const crypto = require('crypto');
const env = require('../config/env');

function getEncryptionKey() {
  const key = Buffer.from(env.cardEncryptionKey, 'base64');

  if (key.length !== 32) {
    throw new Error('CARD_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
  }

  return key;
}

function encryptSensitiveText(plainText) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

function decryptSensitiveText(payload) {
  const key = getEncryptionKey();
  const [ivPart, tagPart, encryptedPart] = String(payload).split('.');

  if (!ivPart || !tagPart || !encryptedPart) {
    throw new Error('Invalid encrypted payload format');
  }

  const iv = Buffer.from(ivPart, 'base64');
  const tag = Buffer.from(tagPart, 'base64');
  const encrypted = Buffer.from(encryptedPart, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

module.exports = {
  encryptSensitiveText,
  decryptSensitiveText
};
