import { spawnSync } from "node:child_process";
import config from "../cloudflare.config.ts";

// Kör nya migreringar i migrations/. Utan --local gäller det databasen på Cloudflare.
// cf vill ha databasens ID. Det läses från cloudflare.config.ts, så att det bara står på ett ställe.
const local = process.argv.includes("--local");
const { id } = config.worker.env.DB;
if (!local && id.startsWith("00000000-")) {
  console.error("Databasen är inte skapad än. Kör `pnpm exec cf d1 create --name wordisco` och skriv in dess ID i cloudflare.config.ts.");
  process.exit(1);
}
const { status, error } = spawnSync("cf", ["d1", "migrations", "apply", id, ...(local ? ["--local"] : [])], { stdio: "inherit" });
if (error) console.error(error.message);
process.exit(status ?? 1);
