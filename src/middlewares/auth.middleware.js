const { verifyAccessToken } = require('../lib/jwt');
const { ApiError } = require('../utils/apiError');

function authenticateRequest(req, res, next) {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    next(new ApiError(401, 'Missing Bearer token'));
    return;
  }

  const payload = verifyAccessToken(token);
  req.auth = {
    userId: payload.sub
  };

  next();
}

module.exports = {
  authenticateRequest
};
