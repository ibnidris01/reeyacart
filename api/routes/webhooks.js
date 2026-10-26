const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../db');

// POST /api/webhooks/paystack
// Paystack sends this when a payment succeeds or fails.
// The raw body is used to verify the signature.
router.post('/paystack', (req, res) => {
  try {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) {
      console.error('PAYSTACK_SECRET_KEY missing');
      return res.sendStatus(500);
    }

    // Signature check
    const hash = crypto
      .createHmac('sha512', secret)
      .update(req.body) // req.body is the raw Buffer here
      .digest('hex');

    const signature = req.headers['x-paystack-signature'];
    if (hash !== signature) {
      console.warn('Paystack webhook: invalid signature');
      return res.sendStatus(401);
    }

    const event = JSON.parse(req.body.toString());

    if (event.event === 'charge.success') {
      const { reference } = event.data;

      // Mark the order as paid and confirmed
      db.prepare(
        `UPDATE orders
         SET payment_status = 'paid',
             status = 'confirmed',
             updated_at = CURRENT_TIMESTAMP
         WHERE payment_reference = ?`
      ).run(reference);
    }

    res.sendStatus(200);
  } catch (err) {
    console.error('Webhook error', err);
    res.sendStatus(500);
  }
});

module.exports = router;