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

function makeToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function createToken(userId, type, ttlMinutes = 30) {
  const raw = makeToken();
  const hash = hashToken(raw);
  const expires = new Date(Date.now() + ttlMinutes * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);

  db.prepare(
    `INSERT INTO verification_tokens (user_id, token_hash, type, expires_at)
     VALUES (?, ?, ?, ?)`
  ).run(userId, hash, type, expires);

  return raw;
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
       VALUES (?, ?, ?, ?, ?, 'customer', 0)`
    ).run(name, email.toLowerCase(), phone || null, hash, address || null);

    const userId = info.lastInsertRowid;

    // Try to send verification email — but don't block registration if it fails
    try {
      const verifyRaw = createToken(userId, 'email_verify', 60 * 24);
      const link = `${process.env.APP_URL || 'http://localhost:5173'}/verify-email?token=${verifyRaw}`;

      sendMail({
        to: email,
        subject: 'Verify your Riyacart email',
        html: `
          <h2>Welcome to Riyacart, ${name}!</h2>
          <p>Please verify your email by clicking the link below. This link expires in 24 hours.</p>
          <p><a href="${link}" style="background:#14804a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;display:inline-block">Verify email</a></p>
          <p>Or paste this into your browser:</p>
          <p style="word-break:break-all;color:#555">${link}</p>
        `,
      }).catch((err) => console.error('Verification email failed:', err.message));
    } catch (mailErr) {
      console.error('Could not queue verification email:', mailErr.message);
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

    res.status(201).json({
      message: 'Account created.',
      user: publicUser(user),
      token: signToken(user),
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- POST /verify-email ---------------- */
router.post('/verify-email', (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Token required' });

  const hash = hashToken(token);
  const row = db.prepare(
    `SELECT * FROM verification_tokens
     WHERE token_hash = ? AND type = 'email_verify' AND used_at IS NULL
       AND expires_at > datetime('now')`
  ).get(hash);

  if (!row) return res.status(400).json({ error: 'Invalid or expired link' });

  db.transaction(() => {
    db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(row.user_id);
    db.prepare('UPDATE verification_tokens SET used_at = datetime("now") WHERE id = ?').run(row.id);
  })();

  res.json({ message: 'Email verified. You can now log in.' });
});

/* ---------------- POST /resend-verification ---------------- */
router.post('/resend-verification', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());

  if (!user || user.email_verified) {
    return res.json({ message: 'If that account exists and is unverified, a new link was sent.' });
  }

  try {
    const verifyRaw = createToken(user.id, 'email_verify', 60 * 24);
    const link = `${process.env.APP_URL}/verify-email?token=${verifyRaw}`;

    await sendMail({
      to: user.email,
      subject: 'Verify your Riyacart email',
      html: `<p><a href="${link}">Verify your email</a></p><p>Link expires in 24 hours.</p>`,
    });
  } catch (err) {
    console.error('Resend failed:', err.message);
  }

  res.json({ message: 'If that account exists and is unverified, a new link was sent.' });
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

    // NOTE: Email verification is currently NOT required to log in.
    // When you're ready to enforce it, uncomment these lines:
    //
    // if (!user.email_verified && user.role !== 'admin') {
    //   return res.status(403).json({
    //     error: 'Please verify your email first.',
    //     code: 'EMAIL_NOT_VERIFIED',
    //   });
    // }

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

    if (name != null) {
      if (!String(name).trim()) return res.status(400).json({ error: 'Name cannot be empty' });
      fields.push('name = ?');
      params.push(String(name).trim());
    }
    if (phone != null) {
      fields.push('phone = ?');
      params.push(String(phone).trim() || null);
    }
    if (address != null) {
      fields.push('address = ?');
      params.push(String(address).trim() || null);
    }
    if (latitude != null) {
      const lat = Number(latitude);
      if (Number.isNaN(lat) || lat < -90 || lat > 90) {
        return res.status(400).json({ error: 'Invalid latitude' });
      }
      fields.push('latitude = ?');
      params.push(lat);
    }
    if (longitude != null) {
      const lng = Number(longitude);
      if (Number.isNaN(lng) || lng < -180 || lng > 180) {
        return res.status(400).json({ error: 'Invalid longitude' });
      }
      fields.push('longitude = ?');
      params.push(lng);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    params.push(req.user.id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

/* ---------------- POST /forgot-password ---------------- */
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());

  if (!user) {
    return res.json({ message: 'If that email is registered, a reset link was sent.' });
  }

  try {
    const raw = createToken(user.id, 'password_reset', 15);
    const link = `${process.env.APP_URL}/reset-password?token=${raw}`;

    await sendMail({
      to: user.email,
      subject: 'Reset your Riyacart password',
      html: `
        <h2>Password reset</h2>
        <p>Click the link below to choose a new password. This link expires in 15 minutes.</p>
        <p><a href="${link}" style="background:#14804a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;display:inline-block">Reset password</a></p>
      `,
    });
  } catch (err) {
    console.error('Reset email failed:', err.message);
  }

  res.json({ message: 'If that email is registered, a reset link was sent.' });
});

/* ---------------- POST /reset-password ---------------- */
router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ error: 'Token and new password required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const hash = hashToken(token);
    const row = db.prepare(
      `SELECT * FROM verification_tokens
       WHERE token_hash = ? AND type = 'password_reset' AND used_at IS NULL
         AND expires_at > datetime('now')`
    ).get(hash);

    if (!row) return res.status(400).json({ error: 'Invalid or expired link' });

    const newHash = await bcrypt.hash(password, 10);

    db.transaction(() => {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, row.user_id);
      db.prepare('UPDATE verification_tokens SET used_at = datetime("now") WHERE id = ?').run(row.id);
    })();

    res.json({ message: 'Password updated. You can now log in.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;