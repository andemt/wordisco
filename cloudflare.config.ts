import { bindings, defineConfig, exports } from "cf/config";

// Det som gäller för spelet på Cloudflare. Bygge och lokal server: wrangler.config.ts
export default defineConfig({
  worker: {
    name: "wordisco",
    compatibilityDate: "2026-12-01",
    entrypoint: "src/index.ts",
    workersDev: true,
    // Startsidan och manifestet går genom Workern, som skriver in texter på rätt språk. Se src/pages.ts.
    assets: { runWorkerFirst: ["/", "/manifest.webmanifest"] },
    env: {
      ASSETS: bindings.assets(),
      // Ett Durable Object per rum, med egen lagring. Klassen finns i src/room.ts.
      ROOMS: bindings.durableObject({ worker: "wordisco", exportName: "Room" }),
      // Databasen med konton: ett enda objekt för alla. Klassen finns i src/accounts.ts.
      ACCOUNTS: bindings.durableObject({ worker: "wordisco", exportName: "Accounts" }),
    },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
      Accounts: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
