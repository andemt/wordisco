-- Det admins gör med konton på adminsidan, se src/admin-store.ts.
-- Användarnamnet är en kopia, så att raden går att läsa även när kontot är raderat. detail är till exempel det gamla och nya namnet.
-- admin_id är Telegram-id:t. Det saknas för det som görs med pnpm dev.
CREATE TABLE admin_log (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  action TEXT NOT NULL,
  account_id INTEGER NOT NULL,
  username TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  admin_id INTEGER,
  admin_name TEXT NOT NULL
);
