import { writeFileSync } from "node:fs";

// Skriver adminsidans hemligheter till en fil åt `cf deploy --secrets-file`: node tools/secrets.ts <fil>
// Körs av .github/workflows/deploy.yml. Värdena kommer från GitHub, se docs/admin.md.
// Det som saknas skickas som "-". Då låses adminsidan, och en lista som har tömts i GitHub töms också på Cloudflare.

const NAMES = ["TELEGRAM_BOT_TOKEN", "SESSION_SECRET", "ADMIN_TELEGRAM_IDS", "CF_ACCOUNT_ID", "CF_ANALYTICS_TOKEN"];
const [path] = process.argv.slice(2);
if (!path) {
  console.error("node tools/secrets.ts <fil>");
  process.exit(1);
}
const secrets = Object.fromEntries(NAMES.map((name) => [name, process.env[name]?.replace(/\s/g, "") || "-"]));
const missing = NAMES.filter((name) => secrets[name] === "-");
if (missing.length) console.warn(`Saknas i GitHub: ${missing.join(", ")}. Se docs/admin.md.`);
writeFileSync(path, JSON.stringify(secrets), { mode: 0o600 });
