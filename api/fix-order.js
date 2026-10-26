const db = require('./db');
const result = db.prepare(
  "UPDATE orders SET status = 'confirmed', payment_status = 'paid' WHERE payment_status = 'unpaid'"
).run();
console.log('✅ Rows updated:', result.changes);