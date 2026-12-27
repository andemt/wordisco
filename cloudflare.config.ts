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
      // D1-databasen med konton. ID:t är ingen hemlighet. Tabellerna finns i migrations/.
      DB: bindings.d1({ name: "wordisco", id: "827980f4-0b78-4bb9-990d-de23c991cee7" }),
    },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
