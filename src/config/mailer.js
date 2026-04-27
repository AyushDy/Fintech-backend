const nodemailer = require('nodemailer');
const env = require('./env');

let transporter = null;

if (env.smtpHost && env.smtpUser && env.smtpPass) {
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass
    }
  });
}

async function sendOtpMessage({ to, code, purpose, channel }) {
  const text = `Your ${purpose} OTP is ${code}. It expires in ${env.otpTtlMinutes} minutes.`;

  if (channel === 'EMAIL' && transporter && env.otpFromEmail) {
    await transporter.sendMail({
      from: env.otpFromEmail,
      to,
      subject: `${purpose} OTP Code`,
      text
    });
    return;
  }

  // Free fallback with no external service dependency.
  console.log(`[OTP][${channel}] ${to} -> ${code}`);
}

module.exports = {
  sendOtpMessage
};
