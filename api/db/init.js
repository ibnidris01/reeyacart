const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'foodstuff.db');
const db = new Database(dbPath);

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

// Seed a default admin if none exists
const bcrypt = require('bcryptjs');
const adminEmail = (process.env.ADMIN_EMAIL || 'admin@riyacart.local').toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
if (!existingAdmin) {
  const hash = bcrypt.hashSync(adminPassword, 10);
  db.prepare(
    `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')`
  ).run('Admin', adminEmail, hash);
  console.log(`✅ Seeded admin: ${adminEmail}`);
} else {
  // Ensure this user is really an admin
  db.prepare(`UPDATE users SET role = 'admin' WHERE email = ?`).run(adminEmail);
  console.log(`ℹ️  Admin already exists: ${adminEmail}`);
}

// Seed a few categories
const cats = [
  ['Grains', 'grains'],
  ['Tubers', 'tubers'],
  ['Oils & Condiments', 'oils-condiments'],
  ['Proteins', 'proteins'],
  ['Vegetables', 'vegetables'],
];
const insertCat = db.prepare(
  `INSERT OR IGNORE INTO categories (name, slug) VALUES (?, ?)`
);
for (const [name, slug] of cats) insertCat.run(name, slug);

console.log('✅ Database initialized at', dbPath);
db.close();