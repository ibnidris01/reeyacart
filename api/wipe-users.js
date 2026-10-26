const db = require('./db');

// Show what exists before deleting
const before = db.prepare('SELECT COUNT(*) n FROM users').get().n;
console.log('Users before:', before);

// Delete in the right order (foreign key constraints)
const wipe = db.transaction(() => {
  db.prepare('DELETE FROM verification_tokens').run();
  db.prepare('DELETE FROM order_items').run();
  db.prepare('DELETE FROM orders').run();
  db.prepare('DELETE FROM users').run();
});

wipe();

const after = db.prepare('SELECT COUNT(*) n FROM users').get().n;
console.log('Users after:', after);
console.log('✅ All users deleted.');