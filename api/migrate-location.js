const db = require('better-sqlite3')('./db/foodstuff.db');

function addColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (cols.some((c) => c.name === column)) {
    console.log(`✓ ${table}.${column} already exists`);
    return;
  }
  db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).run();
  console.log(`+ Added ${table}.${column}`);
}

addColumn('users', 'latitude', 'REAL');
addColumn('users', 'longitude', 'REAL');
addColumn('orders', 'latitude', 'REAL');
addColumn('orders', 'longitude', 'REAL');

console.log('Done.');