-- Delningslänkar och värvning, se AccountStore i src/account-store.ts.
-- share_code är en slumpad kod som bara används i länkar man delar: /sv/K7PX?s=3fa9c1. Den säger inget om kontot.
-- Den skapas när kontot hämtas nästa gång. referred_by är kontot vars länk man kom genom när man skapade sitt eget,
-- och referred_via vad länken gällde: room eller game.
ALTER TABLE accounts ADD COLUMN share_code TEXT;
ALTER TABLE accounts ADD COLUMN referred_by INTEGER;
ALTER TABLE accounts ADD COLUMN referred_via TEXT;
CREATE UNIQUE INDEX accounts_share_code ON accounts(share_code);
CREATE INDEX accounts_referred_by ON accounts(referred_by);

-- Hur många gånger ett kontos länkar har öppnats, av utloggade (guests) och inloggade (members). Inget om vem som öppnade.
CREATE TABLE shares (
  account_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  guests INTEGER NOT NULL,
  members INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, kind)
) WITHOUT ROWID;
