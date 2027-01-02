// Frågorna till statistiken i Cloudflares Analytics Engine. Används av både `pnpm stats` (tools/stats.ts) och adminsidan
// (src/admin.ts). Kolumnerna förklaras i tools/stats-queries.md. En ny fråga läggs till här, och visas av sig själv på båda ställena.

interface Query {
  title: string;
  note?: string;
  /** DAYS byts mot antalet dagar */
  sql: string;
}

export const QUERIES: Record<string, Query> = {
  visits: {
    title: "Besök per dag",
    sql: `SELECT toStartOfDay(timestamp) AS day, SUM(_sample_interval) AS visits
      FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY day ORDER BY day`,
  },
  pages: {
    title: "Sidorna man kommer in på",
    sql: `SELECT blob6 AS page, SUM(_sample_interval) AS visits
      FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY page ORDER BY visits DESC`,
  },
  languages: {
    title: "Besök per land och språk",
    sql: `SELECT blob3 AS country, blob2 AS lang, SUM(_sample_interval) AS visits
      FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY country, lang ORDER BY visits DESC`,
  },
  devices: {
    title: "Besök per sorts enhet",
    sql: `SELECT blob4 AS os, blob5 AS form, SUM(_sample_interval) AS visits
      FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY os, form ORDER BY visits DESC`,
  },
  solo: {
    title: "Dagens ord och Slumpa: påbörjade, klarade och missade",
    note: "Påbörjade som varken är klarade eller missade har man slutat på, eller inte spelat klart än.",
    sql: `SELECT blob7 AS mode, blob2 AS lang,
        SUM(IF(blob1 = 'solo_start', _sample_interval, 0)) AS started,
        SUM(IF(blob8 = 'won', _sample_interval, 0)) AS won,
        SUM(IF(blob8 = 'lost', _sample_interval, 0)) AS lost
      FROM wordisco_events WHERE blob1 IN ('solo_start', 'solo_end') AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY mode, lang ORDER BY started DESC`,
  },
  guesses: {
    title: "Hur många gissningar man behöver",
    sql: `SELECT blob7 AS mode, double1 AS guesses, SUM(_sample_interval) AS won
      FROM wordisco_events WHERE blob1 = 'solo_end' AND blob8 = 'won' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY mode, guesses ORDER BY mode, guesses`,
  },
  words: {
    title: "Hur svåra dagens ord har varit",
    note: "Ordet visas bara för dagar som är slut överallt, så att du själv kan spela dagens.",
    sql: `SELECT double2 AS number, blob2 AS lang,
        SUM(IF(blob1 = 'solo_start', _sample_interval, 0)) AS started,
        SUM(IF(blob8 = 'won', _sample_interval, 0)) AS won,
        SUM(IF(blob8 = 'lost', _sample_interval, 0)) AS lost
      FROM wordisco_events WHERE blob7 = 'daily' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY number, lang ORDER BY number, lang`,
  },
  matches: {
    title: "Matcher i Disco per dag",
    sql: `SELECT toStartOfDay(timestamp) AS day,
        SUM(IF(blob1 = 'match_start', _sample_interval, 0)) AS started,
        SUM(IF(blob1 = 'match_end', _sample_interval, 0)) AS finished,
        SUM(IF(blob1 = 'match_cancel', _sample_interval, 0)) AS cancelled
      FROM wordisco_events WHERE blob1 IN ('match_start', 'match_end', 'match_cancel') AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY day ORDER BY day`,
  },
  players: {
    title: "Hur många som spelar i matcherna",
    sql: `SELECT double3 AS humans, double4 AS bots, SUM(_sample_interval) AS matches
      FROM wordisco_events WHERE blob1 = 'match_start' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY humans, bots ORDER BY matches DESC`,
  },
  settings: {
    title: "Inställningarna man väljer i Disco",
    sql: `SELECT blob2 AS lang, double5 AS rounds, double6 AS minutes, blob9 AS win_by, blob10 AS host, blob11 AS head_start, blob12 AS bot_level, SUM(_sample_interval) AS matches
      FROM wordisco_events WHERE blob1 = 'match_start' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY lang, rounds, minutes, win_by, host, head_start, bot_level ORDER BY matches DESC`,
  },
  shares: {
    title: "Delade länkar",
    note: "Öppnade länkar, och konton som skapades under samma besök.",
    sql: `SELECT IF(blob6 = 'room', 'room', 'game') AS link, blob13 AS sharer,
        SUM(IF(blob1 = 'visit', _sample_interval, 0)) AS opened,
        SUM(IF(blob1 = 'signup', _sample_interval, 0)) AS accounts
      FROM wordisco_events WHERE blob13 != '' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY link, sharer ORDER BY opened DESC`,
  },
  signups: {
    title: "Nya konton per dag",
    sql: `SELECT toStartOfDay(timestamp) AS day, SUM(_sample_interval) AS accounts
      FROM wordisco_events WHERE blob1 = 'signup' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
      GROUP BY day ORDER BY day`,
  },
};

/** Cloudflare sparar statistiken i tre månader */
export const MAX_DAYS = 90;
export type Row = Record<string, string | number>;

/** Kör en av frågorna. Kastar ett fel med Cloudflares svar om det inte går. */
export async function runQuery(name: string, days: number, account: string, token: string): Promise<Row[]> {
  if (!Object.hasOwn(QUERIES, name) || !Number.isInteger(days) || days < 1 || days > MAX_DAYS) throw new Error("bad_query");
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: `${QUERIES[name].sql.replaceAll("DAYS", String(days))} FORMAT JSON`,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Cloudflare svarade ${response.status}: ${text.slice(0, 500)}`);
  // Talen kommer som text
  return (JSON.parse(text).data ?? []).map((row: object) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value])));
}
