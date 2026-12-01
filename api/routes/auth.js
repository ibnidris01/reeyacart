const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db');
const { authRequired } = require('../middleware/auth');
const { sendMail } = require('../mail');

/* ---------------- helpers ---------------- */
function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    address: u.address,
    latitude: u.latitude,
    longitude: u.longitude,
    email_verified: !!u.email_verified,
  };
}

/* ---------------- POST /register ---------------- */
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, password, address } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email.toLowerCase());
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 10);
    const info = db.prepare(
      `INSERT INTO users (name, email, phone, password_hash, address, role, email_verified)
       VALUES (?, ?, ?, ?, ?, 'customer', 1)` // Set email_verified to 1 so they don't get blocked
    ).run(name, email.toLowerCase(), phone || null, hash, address || null);

    const userId = info.lastInsertRowid;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

    // We removed the email sending block so it doesn't crash on Render!
    
    res.status(201).json({
      message: 'Account created.',
      user: publicUser(user),
      token: signToken(user),
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- POST /login ---------------- */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

/* ---------------- POST /admin-login ---------------- */
router.post('/admin-login', async (req, res, next) => {
  try {
    const { email, password, accessCode } = req.body;

    if (!email || !password || !accessCode) {
      return res.status(400).json({ error: 'Email, password and access code are required' });
    }

    const expected = process.env.ADMIN_ACCESS_CODE || '';
    if (!expected || accessCode !== expected) {
      return res.status(401).json({ error: 'Invalid admin access code' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
    if (!user || user.role !== 'admin') {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

/* ---------------- GET /me ---------------- */
router.get('/me', authRequired, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(user) });
});

/* ---------------- PATCH /me ---------------- */
router.patch('/me', authRequired, (req, res, next) => {
  try {
    const { name, phone, address, latitude, longitude } = req.body;
    const fields = [];
    const params = [];

    if (name != null) { fields.push('name = ?'); params.push(String(name).trim()); }
    if (phone != null) { fields.push('phone = ?'); params.push(String(phone).trim() || null); }
    if (address != null) { fields.push('address = ?'); params.push(String(address).trim() || null); }
    if (latitude != null) { fields.push('latitude = ?'); params.push(Number(latitude)); }
    if (longitude != null) { fields.push('longitude = ?'); params.push(Number(longitude)); }

    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    params.push(req.user.id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;