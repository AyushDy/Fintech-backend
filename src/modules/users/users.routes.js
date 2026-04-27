const express = require('express');
const { authenticateRequest } = require('../../middlewares/auth.middleware');
const { getMyProfile } = require('./users.controller');

const router = express.Router();

router.get('/me', authenticateRequest, getMyProfile);

module.exports = router;
