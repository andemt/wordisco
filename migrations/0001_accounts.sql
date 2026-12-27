-- Konton, inloggningar och statistik, se src/account-store.ts.
CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  color TEXT NOT NULL,
  salt TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX sessions_account ON sessions(account_id);

-- lang är tom för disco. last är det senast räknade spelet.
CREATE TABLE stats (
  account_id INTEGER NOT NULL,
  mode TEXT NOT NULL,
  lang TEXT NOT NULL,
  played INTEGER NOT NULL,
  won INTEGER NOT NULL,
  streak INTEGER NOT NULL,
  last TEXT NOT NULL,
  PRIMARY KEY (account_id, mode, lang)
) WITHOUT ROWID;
