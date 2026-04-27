const express = require('express');
const {
  register,
  login,
  resendOtp,
  verifyOtp
} = require('./auth.controller');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/resend-otp', resendOtp);
router.post('/verify-otp', verifyOtp);

module.exports = router;
