const router = require('express').Router();
const db = require('../db');
const { authRequired, adminRequired } = require('../middleware/auth');

// GET /api/products?cat=grains&q=rice
router.get('/', (req, res) => {
  const { cat, q } = req.query;
  const filters = ['p.is_active = 1'];
  const params = [];

  if (cat) {
    filters.push('c.slug = ?');
    params.push(cat);
  }
  if (q) {
    filters.push('p.name LIKE ?');
    params.push(`%${q}%`);
  }

  const products = db.prepare(
    `SELECT p.id, p.name, p.description, p.image_url, p.is_active,
            p.created_at,
            c.id AS category_id, c.name AS category_name, c.slug AS category_slug
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE ${filters.join(' AND ')}
     ORDER BY p.created_at DESC`
  ).all(...params);

  const variantStmt = db.prepare(
    'SELECT id, label, price, unit, stock_qty FROM product_variants WHERE product_id = ? ORDER BY price'
  );

  const result = products.map((p) => ({
    ...p,
    variants: variantStmt.all(p.id),
  }));

  res.json({ products: result });
});

// GET /api/products/:id
router.get('/:id', (req, res) => {
  const product = db.prepare(
    `SELECT p.id, p.name, p.description, p.image_url, p.is_active,
            c.id AS category_id, c.name AS category_name, c.slug AS category_slug
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.id = ?`
  ).get(req.params.id);

  if (!product) return res.status(404).json({ error: 'Product not found' });

  product.variants = db.prepare(
    'SELECT id, label, price, unit, stock_qty FROM product_variants WHERE product_id = ? ORDER BY price'
  ).all(product.id);

  res.json({ product });
});

// POST /api/products — ADMIN only
router.post('/', authRequired, adminRequired, (req, res, next) => {
  try {
    const { name, description, image_url, category_id, variants } = req.body;

    if (!name || !Array.isArray(variants) || variants.length === 0) {
      return res.status(400).json({ error: 'Name and at least one variant are required' });
    }

    const insertProduct = db.prepare(
      `INSERT INTO products (category_id, name, description, image_url)
       VALUES (?, ?, ?, ?)`
    );
    const insertVariant = db.prepare(
      `INSERT INTO product_variants (product_id, label, price, unit, stock_qty)
       VALUES (?, ?, ?, ?, ?)`
    );

    const create = db.transaction(() => {
      const info = insertProduct.run(
        category_id || null,
        name.trim(),
        description?.trim() || null,
        image_url?.trim() || null
      );
      const productId = info.lastInsertRowid;

      for (const v of variants) {
        insertVariant.run(
          productId,
          v.label.trim(),
          Math.round(Number(v.price)),
          v.unit.trim(),
          Number(v.stock_qty) || 0
        );
      }
      return productId;
    });

    const productId = create();
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    product.variants = db.prepare('SELECT * FROM product_variants WHERE product_id = ?').all(productId);

    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

// PUT /api/products/:id — ADMIN only
router.put('/:id', authRequired, adminRequired, (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, image_url, category_id, variants, is_active } = req.body;

    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    if (!name || !Array.isArray(variants) || variants.length === 0) {
      return res.status(400).json({ error: 'Name and at least one variant are required' });
    }

    const update = db.transaction(() => {
      db.prepare(
        `UPDATE products
         SET name = ?, description = ?, image_url = ?, category_id = ?, is_active = ?
         WHERE id = ?`
      ).run(
        name.trim(),
        description?.trim() || null,
        image_url?.trim() || null,
        category_id || null,
        is_active == null ? 1 : (is_active ? 1 : 0),
        id
      );

      const existingVariants = db.prepare('SELECT id FROM product_variants WHERE product_id = ?').all(id);
      const incomingIds = variants.map(v => v.id).filter(Boolean);

      // Delete removed variants ONLY if they haven't been ordered
      for (const ev of existingVariants) {
        if (!incomingIds.includes(ev.id)) {
          const inUse = db.prepare('SELECT 1 FROM order_items WHERE variant_id = ? LIMIT 1').get(ev.id);
          if (!inUse) {
            db.prepare('DELETE FROM product_variants WHERE id = ?').run(ev.id);
          }
        }
      }

      // Update existing or insert new
      const updateVariant = db.prepare(
        `UPDATE product_variants SET label=?, price=?, unit=?, stock_qty=? WHERE id=? AND product_id=?`
      );
      const insertVariant = db.prepare(
        `INSERT INTO product_variants (product_id, label, price, unit, stock_qty) VALUES (?, ?, ?, ?, ?)`
      );

      for (const v of variants) {
        if (v.id) {
          updateVariant.run(
            v.label.trim(),
            Math.round(Number(v.price)),
            v.unit.trim(),
            Number(v.stock_qty) || 0,
            v.id, id
          );
        } else {
          insertVariant.run(
            id,
            v.label.trim(),
            Math.round(Number(v.price)),
            v.unit.trim(),
            Number(v.stock_qty) || 0
          );
        }
      }
    });

    update();

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    product.variants = db.prepare('SELECT * FROM product_variants WHERE product_id = ?').all(id);

    res.json({ product });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/products/:id — ADMIN only
// Safely soft-deletes if the product has been ordered.
router.delete('/:id', authRequired, adminRequired, (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Check if any variant of this product is in an order
    const hasOrders = db.prepare(
      `SELECT 1 FROM order_items oi 
       JOIN product_variants pv ON pv.id = oi.variant_id 
       WHERE pv.product_id = ? LIMIT 1`
    ).get(id);

    if (hasOrders) {
      // Soft delete
      db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(id);
      return res.json({ ok: true, message: 'Product has existing orders. It has been hidden from the store instead of deleted.' });
    }

    // No orders, safe to hard delete
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Product not found' });
    
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;