import { defineConfig } from "@playwright/test";
import { readFileSync } from "node:fs";
// Runs against a local Supabase (npx supabase start) and local stand-ins for Midtrans and the AI provider.
for (const l of readFileSync(".env.local", "utf8").split("\n")) { const m = /^([A-Z_]+)=(.*)$/.exec(l); if (m) process.env[m[1]] ??= m[2]; }
if (!/127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) throw new Error("These tests create and change data. Point .env.local at a local Supabase first.");
const stand = "http://127.0.0.1:4010";
export const testEnv = { MIDTRANS_SERVER_KEY: "SB-Mid-server-test", MIDTRANS_IS_PRODUCTION: "false", MIDTRANS_TEST_BASE: stand, ANTHROPIC_API_KEY: "test-key", ANTHROPIC_BASE_URL: stand, COMPANY_NAME: "PT Contoh Uji", COMPANY_ADDRESS: "Jl. Contoh 1, Bandung", COMPANY_EMAIL: "halo@example.com", COMPANY_PHONE: "+62 812 0000 0000", HTTPS_PROXY: "", HTTP_PROXY: "" };
export default defineConfig({
  testDir: "e2e", workers: 1, timeout: 60_000, expect: { timeout: 7_000 }, reporter: "list",
  use: { baseURL: "http://localhost:3000", viewport: { width: 1360, height: 900 }, locale: "id-ID", timezoneId: "Asia/Jakarta", actionTimeout: 10_000 },
  webServer: [
    { command: "node e2e/stand-ins.mjs", url: `${stand}/health`, reuseExistingServer: false },
    { command: "npx next start", url: "http://localhost:3000/login", env: testEnv, reuseExistingServer: false },
  ],
});
