import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

export const password = "Rahasia123";
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
export const service = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
export async function api(email: string) {
  const c = createClient(url, anon, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}
/** The link from the newest message sent to this address, read from the local mailbox. */
export async function mailLink(email: string, contains: string) {
  for (let i = 0; i < 30; i++) {
    const { messages } = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    for (const m of messages ?? []) {
      const { HTML } = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${m.ID}`)).json();
      const link = [...HTML.matchAll(/href="([^"]+)"/g)].map((x) => x[1].replaceAll("&amp;", "&")).find((l) => l.includes(contains));
      if (link) return link;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`No mail for ${email} with ${contains}`);
}
export async function register(page: Page, name: string, email: string, start = "/register") {
  await page.goto(start);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await mailLink(email, "type=signup"));
}
export async function login(page: Page, email: string, pass = password) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(pass);
  await page.getByRole("button", { name: "Log in" }).click();
}
export const dialog = (page: Page) => page.locator("dialog[open]").last();
/** Runs SQL in the local database container, for what only an operator can do. */
export const sql = (q: string) => execFileSync("docker", ["exec", "supabase_db_finance-business-manager", "psql", "-U", "postgres", "-Atc", q]).toString().trim();
export const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
