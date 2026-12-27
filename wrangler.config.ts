import { networkInterfaces } from "node:os";
import { defineWranglerConfig } from "wrangler/experimental-config";

// Datorns adress på wifi, så att QR-koden fungerar även när spelet är öppet på localhost
const addresses = Object.values(networkInterfaces()).flat()
  .filter((net) => net?.family === "IPv4" && !net.internal)
  .map((net) => net!.address);
const lan = addresses.find((address) => address.startsWith("192.168.")) ?? addresses[0] ?? "";

// Bygge och lokal server. cf använder Wrangler för båda.
export default defineWranglerConfig({
  // 0.0.0.0 gör att även mobilen når spelet, på samma wifi.
  dev: { ip: "0.0.0.0", port: 8787 },
  define: {
    LAN_ADDRESS: JSON.stringify(lan),
    // Testpanelen (src/dev.ts) finns bara när spelet startas med "pnpm dev", inte i det som publiceras
    DEV: JSON.stringify(process.env.npm_lifecycle_event === "dev"),
  },
  assetsDirectory: "./public",
});
