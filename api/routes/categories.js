const router = require('express').Router();
const db = require('../db');
const { authRequired, adminRequired } = require('../middleware/auth');

// Public — list all
router.get('/', (req, res) => {
  const categories = db.prepare('SELECT id, name, slug FROM categories ORDER BY name').all();
  res.json({ categories });
});

// Admin — create
router.post('/', authRequired, adminRequired, (req, res, next) => {
  try {
    const { name, slug } = req.body;
    if (!name || !slug) return res.status(400).json({ error: 'Name and slug are required' });

    const info = db.prepare('INSERT INTO categories (name, slug) VALUES (?, ?)').run(name.trim(), slug.trim().toLowerCase());
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ category });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Category slug already exists' });
    }
    next(err);
  }
});

// Admin — delete
router.delete('/:id', authRequired, adminRequired, (req, res, next) => {
  try {
    const result = db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'Category not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});


// Admin — update
router.put('/:id', authRequired, adminRequired, (req, res, next) => {
  try {
    const { name, slug } = req.body;
    if (!name || !slug) return res.status(400).json({ error: 'Name and slug are required' });

    const result = db
      .prepare('UPDATE categories SET name = ?, slug = ? WHERE id = ?')
      .run(name.trim(), slug.trim().toLowerCase(), req.params.id);

    if (result.changes === 0) return res.status(404).json({ error: 'Category not found' });

    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
    res.json({ category });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Category slug already exists' });
    }
    next(err);
  }
});

module.exports = router;