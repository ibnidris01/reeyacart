const db = require('better-sqlite3')('./db/foodstuff.db');

function addColumn(table, column, def) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (cols.some((c) => c.name === column)) return;
  db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`).run();
  console.log(`+ ${table}.${column}`);
}

addColumn('users', 'email_verified', 'INTEGER NOT NULL DEFAULT 0');

// Existing users are grandfathered in (FIXED QUOTES HERE)
db.prepare("UPDATE users SET email_verified = 1 WHERE created_at < datetime('now')").run();

db.exec(`
  CREATE TABLE IF NOT EXISTS verification_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK(type IN ('email_verify','password_reset')),
    expires_at DATETIME NOT NULL,
    used_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_tokens_hash ON verification_tokens(token_hash);
  CREATE INDEX IF NOT EXISTS idx_tokens_user ON verification_tokens(user_id);
`);

console.log('Done.');