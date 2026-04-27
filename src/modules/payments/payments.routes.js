const express = require('express');
const { authenticateRequest } = require('../../middlewares/auth.middleware');
const {
  createCard,
  listCards,
  deleteCard,
  createIdentity,
  listIdentities,
  createPaymentIntent,
  updatePaymentIntentStatus
} = require('./payments.controller');

const router = express.Router();

router.use(authenticateRequest);

router.post('/cards', createCard);
router.get('/cards', listCards);
router.delete('/cards/:cardId', deleteCard);

router.post('/identities', createIdentity);
router.get('/identities', listIdentities);

router.post('/intents', createPaymentIntent);
router.patch('/intents/:paymentIntentId/status', updatePaymentIntentStatus);

module.exports = router;
