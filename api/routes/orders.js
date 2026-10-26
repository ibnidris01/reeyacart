const router = require('express').Router();
const axios = require('axios');
const db = require('../db');
const { authRequired } = require('../middleware/auth');

/* ---------------- helpers ---------------- */
function generateReference(orderId) {
  return `RIYACART-${orderId}-${Date.now()}`;
}

/* ---------------- GET /api/orders — my orders ---------------- */
router.get('/', authRequired, (req, res) => {
  const orders = db.prepare(
    `SELECT id, total, delivery_fee, status, payment_status, payment_reference,
            delivery_type, address, created_at
     FROM orders
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT 100`
  ).all(req.user.id);

  const itemsStmt = db.prepare(
    `SELECT product_name, variant_label, qty, unit_price, subtotal
     FROM order_items WHERE order_id = ?`
  );

  res.json({
    orders: orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) })),
  });
});

/* ---------------- POST /api/orders — create order + init Paystack ---------------- */
router.post('/', authRequired, async (req, res, next) => {
  try {
    const { items, deliveryType = 'delivery', address, latitude, longitude } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }
    if (deliveryType === 'delivery' && !String(address || '').trim()) {
      return res.status(400).json({ error: 'Delivery address is required' });
    }

    // Pull product info for each variant + validate stock
    const lookupVariant = db.prepare(
      `SELECT v.id AS variant_id, v.label, v.price, v.unit, v.stock_qty,
              p.id AS product_id, p.name AS product_name
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       WHERE v.id = ? AND p.is_active = 1`
    );

    let subtotal = 0;
    const lineItems = [];

    for (const item of items) {
      const qty = Number(item.qty);
      if (!qty || qty < 1) {
        return res.status(400).json({ error: 'Invalid quantity' });
      }

      const v = lookupVariant.get(item.variantId);
      if (!v) {
        return res.status(400).json({ error: `Product variant ${item.variantId} not found` });
      }
      if (v.stock_qty < qty) {
        return res.status(400).json({
          error: `Not enough stock for ${v.product_name} — ${v.label}. Only ${v.stock_qty} left.`,
        });
      }

      const lineSubtotal = v.price * qty;
      subtotal += lineSubtotal;

      lineItems.push({
        variant_id: v.variant_id,
        product_name: v.product_name,
        variant_label: v.label,
        qty,
        unit_price: v.price,
        subtotal: lineSubtotal,
      });
    }

    const deliveryFee = deliveryType === 'pickup' ? 0 : 50000; // ₦500 flat
    const total = subtotal + deliveryFee;

    const createOrder = db.transaction(() => {
      const info = db.prepare(
        `INSERT INTO orders
          (user_id, total, delivery_fee, status, payment_status, delivery_type,
           address, latitude, longitude)
         VALUES (?, ?, ?, 'pending', 'unpaid', ?, ?, ?, ?)`
      ).run(
        req.user.id,
        total,
        deliveryFee,
        deliveryType,
        address || null,
        latitude ?? null,
        longitude ?? null
      );

      const orderId = info.lastInsertRowid;
      const reference = generateReference(orderId);

      db.prepare('UPDATE orders SET payment_reference = ? WHERE id = ?').run(reference, orderId);

      const insertItem = db.prepare(
        `INSERT INTO order_items
          (order_id, variant_id, product_name, variant_label, qty, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const li of lineItems) {
        insertItem.run(
          orderId,
          li.variant_id,
          li.product_name,
          li.variant_label,
          li.qty,
          li.unit_price,
          li.subtotal
        );
      }

      return { orderId, reference };
    });

    const { orderId, reference } = createOrder();

    // Initialize Paystack transaction from the server
    const paystackRes = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email: req.user.email,
        amount: total, // already in kobo
        reference,
        callback_url: `${process.env.FRONTEND_URL?.split(',')[0] || 'http://localhost:5173'}/checkout/success`,
        metadata: { orderId, userId: req.user.id },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const { access_code, authorization_url } = paystackRes.data.data;

    res.status(201).json({
      orderId,
      reference,
      access_code,
      authorization_url,
      total,
    });
  } catch (err) {
    // Log Paystack error detail for debugging
    if (err.response?.data) console.error('Paystack init error:', err.response.data);
    next(err);
  }
});

/* ---------------- GET /api/orders/verify/:reference ---------------- */
router.get('/verify/:reference', authRequired, async (req, res, next) => {
  try {
    const { reference } = req.params;

    const order = db.prepare(
      `SELECT id, user_id, total, status, payment_status
       FROM orders WHERE payment_reference = ?`
    ).get(reference);

    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.user_id !== req.user.id) return res.status(403).json({ error: 'Not your order' });

    // Already paid — return immediately
    if (order.payment_status === 'paid') {
      return res.json({ status: 'success', orderId: order.id });
    }

    // Ask Paystack to verify
    const verifyRes = await axios.get(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
    );

    const data = verifyRes.data.data;

    if (data.status !== 'success') {
      db.prepare(
        "UPDATE orders SET payment_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
      ).run(order.id);
      return res.json({ status: 'failed', orderId: order.id, gatewayStatus: data.status });
    }

    // Check amount matches (Paystack returns amount in kobo)
    if (Number(data.amount) < Number(order.total)) {
      return res.status(400).json({ error: 'Amount paid is less than order total' });
    }

    // Mark paid + decrement stock in one transaction
    const confirmOrder = db.transaction(() => {
      db.prepare(
        `UPDATE orders
         SET payment_status = 'paid',
             status = 'confirmed',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      ).run(order.id);

      const items = db.prepare(
        'SELECT variant_id, qty FROM order_items WHERE order_id = ?'
      ).all(order.id);

      const decStock = db.prepare(
        'UPDATE product_variants SET stock_qty = MAX(stock_qty - ?, 0) WHERE id = ?'
      );
      for (const it of items) decStock.run(it.qty, it.variant_id);
    });

    confirmOrder();

    res.json({ status: 'success', orderId: order.id });
  } catch (err) {
    if (err.response?.data) console.error('Paystack verify error:', err.response.data);
    next(err);
  }
});

/* ---------------- GET /api/orders/:id ---------------- */
router.get('/:id', authRequired, (req, res) => {
  const order = db.prepare(
    `SELECT id, total, delivery_fee, status, payment_status, payment_reference,
            delivery_type, address, created_at
     FROM orders WHERE id = ? AND user_id = ?`
  ).get(req.params.id, req.user.id);

  if (!order) return res.status(404).json({ error: 'Order not found' });

  order.items = db.prepare(
    `SELECT product_name, variant_label, qty, unit_price, subtotal
     FROM order_items WHERE order_id = ?`
  ).all(order.id);

  res.json({ order });
});

module.exports = router;