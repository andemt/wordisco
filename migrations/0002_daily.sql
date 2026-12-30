-- Dagens ord för den som är inloggad, så att spelet följer med till andra enheter. Se saveDaily i src/account-store.ts.
-- Bara det senaste per språk sparas. guesses är orden med komma emellan.
CREATE TABLE daily (
  account_id INTEGER NOT NULL,
  lang TEXT NOT NULL,
  number INTEGER NOT NULL,
  guesses TEXT NOT NULL,
  PRIMARY KEY (account_id, lang)
) WITHOUT ROWID;
