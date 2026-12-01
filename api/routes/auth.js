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
    
    // We insert with email_verified = 1 so they can log in immediately
    const info = db.prepare(
      `INSERT INTO users (name, email, phone, password_hash, address, role, email_verified)
       VALUES (?, ?, ?, ?, ?, 'customer', 1)`
    ).run(name, email.toLowerCase(), phone || null, hash, address || null);

    const userId = info.lastInsertRowid;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

    // Generate token
    const token = signToken(user);

    res.status(201).json({
      message: 'Account created.',
      user: publicUser(user),
      token: token,
    });
  } catch (err) {
    console.error("REGISTRATION CRASH:", err); // This will print to Render logs
    res.status(500).json({ error: 'Server error during registration. Check logs.' });
  }
});