// Hemligheterna som adminsidan behöver, se docs/admin.md. De står inte i cloudflare.config.ts, för då skulle spelet inte
// gå att publicera utan dem. Saknas de är adminsidan låst.
declare namespace Cloudflare {
  interface Env {
    TELEGRAM_BOT_TOKEN?: string;
    SESSION_SECRET?: string;
    ADMIN_TELEGRAM_IDS?: string;
    CF_ACCOUNT_ID?: string;
    CF_ANALYTICS_TOKEN?: string;
  }
}
