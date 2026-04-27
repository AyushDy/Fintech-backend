const { Prisma } = require('@prisma/client');
const { ZodError } = require('zod');
const { ApiError } = require('../utils/apiError');

function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
}

function errorHandler(error, req, res, next) {
  let statusCode = 500;
  let message = 'Internal server error';
  let details = null;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = error.issues;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    statusCode = 400;

    if (error.code === 'P2002') {
      message = 'Unique constraint violation';
      details = error.meta;
    } else if (error.code === 'P2025') {
      statusCode = 404;
      message = 'Resource not found';
    } else {
      message = 'Database request error';
      details = {
        code: error.code
      };
    }
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    message = 'Invalid database payload';
  }

  res.status(statusCode).json({
    message,
    details,
    stack: process.env.NODE_ENV === 'production' ? undefined : error.stack
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
