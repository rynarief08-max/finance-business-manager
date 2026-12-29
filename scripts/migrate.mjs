// Applies new files in supabase/migrations before a production build on Vercel. Already applied files are skipped.
import { spawnSync } from "node:child_process";

const url = process.env.POSTGRES_URL_NON_POOLING;
if (process.env.VERCEL_ENV !== "production" || !url) {
  console.log("Migrations skipped: not a production build with a database.");
  process.exit(0);
}
const secret = decodeURIComponent(new URL(url).password);
const clean = (s) => [url, secret, encodeURIComponent(secret)].reduce((t, x) => (x ? t.replaceAll(x, "***") : t), s ?? "");
const r = spawnSync("npx", ["supabase", "db", "push", `--remote=${url}`, "--yes"], { encoding: "utf8", timeout: 300_000 });
console.log(clean(r.stdout), clean(r.stderr));
if (r.status !== 0) {
  console.error("Migrations failed, so this version is not deployed.", r.error ? clean(r.error.message) : "");
  process.exit(1);
}
