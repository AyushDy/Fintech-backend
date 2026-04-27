const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { ApiError } = require('../utils/apiError');

function createAccessToken(payload) {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn
  });
}

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.jwtAccessSecret);
  } catch (error) {
    throw new ApiError(401, 'Invalid or expired access token');
  }
}

module.exports = {
  createAccessToken,
  verifyAccessToken
};
