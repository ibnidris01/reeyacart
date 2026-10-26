const bcrypt = require('bcryptjs');
const db = require('better-sqlite3')('./db/foodstuff.db');

const email = 'admin@riyacart.local';
const password = 'Admin123!';

const hash = bcrypt.hashSync(password, 10);

db.prepare("DELETE FROM users WHERE role = 'admin'").run();

db.prepare(
  "INSERT INTO users (name, email, password_hash, role) VALUES ('Admin', ?, ?, 'admin')"
).run(email, hash);

console.log('DONE.');
console.log('  email:    ' + email);
console.log('  password: ' + password);
console.log('  code:     Secret123!');