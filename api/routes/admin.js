const router = require('express').Router();
const db = require('../db');
const { authRequired, adminRequired } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `product-${Date.now()}${ext}`);
  },
});
const upload = multer({ storage });

router.use(authRequired, adminRequired);

// POST /api/admin/upload
router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

// GET /api/admin/stats
router.get('/stats', (req, res) => {
  const products = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  const activeProducts = db.prepare('SELECT COUNT(*) AS n FROM products WHERE is_active = 1').get().n;
  const ordersToday = db.prepare(
    "SELECT COUNT(*) AS n FROM orders WHERE date(created_at) = date('now')"
  ).get().n;
  const ordersAll = db.prepare('SELECT COUNT(*) AS n FROM orders').get().n;
  const pending = db.prepare(
    "SELECT COUNT(*) AS n FROM orders WHERE status = 'pending'"
  ).get().n;
  const revenuePaid = db.prepare(
    "SELECT COALESCE(SUM(total), 0) AS n FROM orders WHERE payment_status = 'paid'"
  ).get().n;
  const lowStock = db.prepare(
    'SELECT COUNT(*) AS n FROM product_variants WHERE stock_qty <= 5'
  ).get().n;

  res.json({
    products,
    activeProducts,
    ordersToday,
    ordersAll,
    pending,
    revenuePaid,
    lowStock,
  });
});

// GET /api/admin/orders?status=...
router.get('/orders', (req, res) => {
  const { status } = req.query;
  const where = status ? 'WHERE o.status = ?' : '';
  const params = status ? [status] : [];

  const orders = db.prepare(
    `SELECT o.id, o.total, o.delivery_fee, o.status, o.payment_status,
            o.payment_reference, o.delivery_type, o.address, o.created_at,
            u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${where}
     ORDER BY o.created_at DESC
     LIMIT 200`
  ).all(...params);

  const itemsStmt = db.prepare(
    `SELECT product_name, variant_label, qty, unit_price, subtotal
     FROM order_items WHERE order_id = ?`
  );

  const result = orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) }));
  res.json({ orders: result });
});

// PATCH /api/admin/orders/:id
router.patch('/orders/:id', (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, payment_status } = req.body;

    const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Order not found' });

    const allowedStatus = ['pending','confirmed','packed','out_for_delivery','delivered','cancelled'];
    const allowedPay = ['unpaid','paid','failed','refunded'];

    if (status && !allowedStatus.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    if (payment_status && !allowedPay.includes(payment_status)) {
      return res.status(400).json({ error: 'Invalid payment_status' });
    }

    db.prepare(
      `UPDATE orders
       SET status = COALESCE(?, status),
           payment_status = COALESCE(?, payment_status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(status || null, payment_status || null, id);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;