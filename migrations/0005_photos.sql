-- Bilder som admin har satt på ett konto, se setPhoto i src/admin-store.ts. Högst en per konto.
-- id är slumpat och står i bildens adress. I accounts.avatar heter bilden photo-<id>, som en figur bland andra.
-- image är en JPEG på 256 × 256 px som base64. figure är den tecknade figuren från innan, som kommer tillbaka när bilden tas bort.
CREATE TABLE photos (
  account_id INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  image TEXT NOT NULL,
  figure TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
