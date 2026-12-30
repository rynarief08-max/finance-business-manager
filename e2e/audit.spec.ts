// Pre-launch audit: every link and button, every role on every page and write, branches, consolidated figures, screen sizes and real downloads.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import { api, dialog, login, password, service, sql } from "./helpers";

const run = Date.now().toString(36), mail = (n: string) => `${n}-${run}@example.com`;
type Client = Awaited<ReturnType<typeof api>>;
let bid = "", second = "", b = "", today = "", c: Client, page: Page;
const ids: Record<string, string> = {}, problems: string[] = [];
const watch = (p: Page) => { p.on("pageerror", (e) => problems.push(`${p.url()}: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) problems.push(`${p.url()}: ${m.text()}`); }); };
const must = async <T>(q: PromiseLike<{ data: T; error: { message: string } | null }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.data as NonNullable<T>; };
async function user(name: string) {
  const { data, error } = await service.auth.admin.createUser({ email: mail(name), password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error; return data.user.id;
}
async function open(browser: Browser, name: string, options = {}) {
  const ctx = await browser.newContext({ acceptDownloads: true, ...options }), p = await ctx.newPage(); watch(p);
  await login(p, mail(name)); await p.waitForURL((u) => !u.pathname.startsWith("/login")); return p;
}
const tx = (client: Client, business: string, p: Record<string, unknown>, id: string | null = null) => client.rpc("save_transaction", { p_business: business, p_id: id, p: { transaction_date: today, payment_method: "cash", description: "audit", ...p }, p_key: randomUUID() });
const card = (name: string) => page.locator("main .card").filter({ has: page.getByText(name, { exact: true }) }).first();

test.beforeAll(async ({ browser }) => {
  sql("delete from private.rate_limits"); today = sql("select (now() at time zone 'Asia/Jakarta')::date");
  const owner = await user("boss"); for (const r of ["admin", "accountant", "cashier", "viewer", "branchy"]) await user(r);
  sql(`insert into subscriptions (user_id, plan_id, price_paid, period_start, period_end) select '${owner}', id, price, now(), now() + interval '30 days' from subscription_plans where code='enterprise'`);
  c = await api(mail("boss"));
  const biz = async (name: string) => { const id = await must(c.rpc("create_business", { p: { name, category: "Services", business_type: "PT" } })); await must(c.from("businesses").update({ onboarding_completed: true }).eq("id", id).select()); return id as string; };
  bid = await biz("Audit Satu"); second = await biz("Audit Dua"); b = `/b/${bid}`;
  const acc = (business: string, name: string, opening_balance: number) => must(c.rpc("save_account", { p_business: business, p_id: null, p: { name, type: "bank", opening_balance, opening_date: `${Number(today.slice(0, 4)) - 1}-01-01` } })) as Promise<string>;
  ids.bank = await acc(bid, "Bank", 1000000); ids.cash = await acc(bid, "Cash", 0); ids.old = await acc(bid, "Old wallet", 0); ids.bank2 = await acc(second, "Bank", 500000);
  for (const [k, business, name] of [["sales", bid, "Product Sales"], ["rent", bid, "Rent"], ["sales2", second, "Product Sales"]]) ids[k] = (await must(c.from("categories").select("id").eq("business_id", business).eq("name", name).single())).id;
  for (const n of ["Bandung", "Surabaya"]) ids[n] = (await must(c.from("branches").insert({ business_id: bid, name: n }).select("id").single())).id;
  for (const role of ["admin", "accountant", "cashier", "viewer", "branchy"]) {
    const invite = await must(c.rpc("invite_member", { p_business: bid, p_email: mail(role), p_role: role === "branchy" ? "admin" : role }));
    await must((await api(mail(role))).rpc("accept_invitation", { p_id: invite }));
  }
  const members = await must(c.rpc("list_members", { p_business: bid }));
  await must(c.rpc("update_member", { p_id: members.find((m: { email: string }) => m.email === mail("branchy")).id, p_role: "admin", p_modules: null, p_branch: ids.Bandung }));
  // Income 300.000 + 200.000 in branches, 100.000 without; expense 150.000; transfer 400.000; second business 70.000.
  ids.bdg = await must(tx(c, bid, { type: "income", amount: 300000, account_id: ids.bank, category_id: ids.sales, branch_id: ids.Bandung, description: "Bandung sale", party_name: "Budi" }));
  await must(tx(c, bid, { type: "income", amount: 200000, account_id: ids.cash, category_id: ids.sales, branch_id: ids.Surabaya, description: "Surabaya sale" }));
  await must(tx(c, bid, { type: "income", amount: 100000, account_id: ids.cash, category_id: ids.sales, description: "Office sale" }));
  await must(tx(c, bid, { type: "expense", amount: 150000, account_id: ids.bank, category_id: ids.rent, branch_id: ids.Bandung, description: "Bandung rent" }));
  await must(tx(c, bid, { type: "transfer", amount: 400000, account_id: ids.bank, to_account_id: ids.cash, description: "Move cash" }));
  await must(tx(c, second, { type: "income", amount: 70000, account_id: ids.bank2, category_id: ids.sales2, description: "Second sale" }));
  ids.ar = await must(c.rpc("save_receivable", { p_business: bid, p_id: null, p: { contact_name: "PT Audit", total_amount: 90000, issue_date: today, due_date: today, category_id: ids.sales }, p_key: randomUUID() }));
  ids.ap = await must(c.rpc("save_payable", { p_business: bid, p_id: null, p: { contact_name: "CV Audit", total_amount: 60000, issue_date: today, due_date: today, category_id: ids.rent }, p_key: randomUUID() }));
  await must(c.rpc("save_asset", { p_business: bid, p_id: null, p: { name: "Printer", category: "electronics", purchase_date: today, purchase_price: 50000, current_value: 50000, condition: "new", account_id: ids.bank }, p_key: randomUUID() }));
  page = await open(browser, "boss");
});
test.afterAll(() => expect(problems, "browser console").toEqual([]));

test("figures: branches, transfers and the consolidated report match a hand calculation", async () => {
  await page.goto(`${b}/dashboard`);
  await expect(card("Total income")).toContainText("Rp600.000"); await expect(card("Total expenses")).toContainText("Rp150.000"); await expect(card("Net profit")).toContainText("Rp450.000");
  await expect(card("Cash balance")).toContainText("Rp1.400.000"); // 1.000.000 + 600.000 - 150.000 - 50.000 for the printer
  await page.goto(`${b}/reports/profit-loss?branch=${ids.Bandung}`); await expect(page.locator("main")).toContainText("Branch: Bandung."); await expect(page.locator("main table").last()).toContainText("Rp150.000");
  await page.goto(`${b}/reports/monthly?branch=${ids.Bandung}`); await expect(page.locator("main")).toContainText("Cash figures cover the whole business");
  await page.goto(`${b}/reports/cash-flow`); await expect(page.getByRole("row", { name: /Closing cash balance/ })).toContainText("Rp1.400.000"); await expect(page.getByRole("row", { name: /Net cash from operations/ })).toContainText("Rp450.000");
  await page.goto(`${b}/reports/consolidated?basis=cash`);
  const total = page.getByRole("row", { name: /^Total/ }); for (const n of ["Rp670.000", "Rp150.000", "Rp520.000", "Rp1.970.000", "Rp90.000", "Rp60.000"]) await expect(total).toContainText(n);
});

test("every internal link opens", async () => {
  test.setTimeout(300_000);
  const seen = new Set<string>(), queue = [`${b}/dashboard`, "/", "/pricing", "/account"], shape = (h: string) => h.replace(/[0-9a-f-]{36}/g, (x) => (x === bid ? "B" : "ID")).replace(/page=\d+/, "page=N");
  while (queue.length) {
    const href = queue.shift()!; if (seen.has(shape(href))) continue; seen.add(shape(href));
    if (href.startsWith("/api/")) { sql("delete from private.rate_limits"); expect((await page.request.get(href)).status(), href).toBe(200); continue; }
    const r = await page.goto(href); expect(r!.status(), href).toBe(200); await page.waitForLoadState("networkidle"); // some links redirect after streaming starts
    await expect(page.getByText("This page could not load"), href).toHaveCount(0);
    const at = new URL(page.url());
    for (const raw of await page.locator("a[href]").evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href))) { const u = new URL(raw); if (u.origin === at.origin && !u.pathname.startsWith(`/b/${second}`)) queue.push(u.pathname + u.search); }
  }
  console.log(`${seen.size} distinct links opened`); expect(seen.size).toBeGreaterThan(40);
});

test("every button does something", async () => {
  test.setTimeout(240_000);
  const pages = ["dashboard", "transactions", "income", "expenses", "accounts", `accounts/${ids.bank}`, "receivables", "receivables?tab=contacts", "payables", "payables?tab=contacts", "assets", "employees", "settings", "settings?tab=categories", "settings?tab=branches", "subscription", "help", `transactions?view=${ids.bdg}`, `receivables?view=${ids.ar}`, `payables?view=${ids.ap}`];
  const dead: string[] = []; let clicked = 0;
  for (const path of pages) {
    await page.goto(`${b}/${path}`); await page.waitForLoadState("networkidle");
    const scope = path.includes("view=") ? "dialog[open] button:visible" : "button:visible";
    const names = await page.locator(scope).evaluateAll((l) => l.map((x) => (x as HTMLButtonElement).disabled ? null : (x.getAttribute("aria-label") || x.textContent || "").trim()));
    const done = new Set<string>();
    for (const [i, name] of names.entries()) {
      // Print and Upload logo open a browser window outside the page. Submits change data and are covered by the journeys; pressed toggles already show their state.
      if (!name || done.has(name) || /^(Log out|Print|Upload logo|Save settings|Mark all as read|Hide|Show)$/.test(name)) continue; done.add(name);
      const button = page.locator(scope).nth(i); if ((await button.getAttribute("aria-pressed")) === "true") continue;
      const state = () => page.evaluate(() => location.href + document.body.innerHTML + [...document.querySelectorAll("dialog")].map((d) => d.open));
      const before = await state(); await button.click(); clicked++;
      await expect.poll(async () => (await state()) !== before, { timeout: 4000 }).toBe(true).catch(() => dead.push(`${path}: ${name}`));
      const modal = page.locator("dialog[open]").last();
      if (await modal.count()) { const box = (await modal.boundingBox())!; if (box.y < -1 || box.y + box.height > 901) dead.push(`${path}: ${name} dialog leaves the screen`); }
      await page.goto(`${b}/${path}`);
    }
  }
  console.log(`${clicked} buttons clicked`); expect(dead).toEqual([]);
});

test("each role opens only its pages", async ({ browser }) => {
  test.setTimeout(150_000);
  const all = ["dashboard", "transactions", "income", "expenses", "accounts", "receivables", "payables", "assets", "reports", "reports/income-statement", "employees", "settings", "subscription", "notifications", "help"];
  const always = ["notifications", "help"], books = ["dashboard", "transactions", "income", "expenses", "accounts", "receivables", "payables", "assets", "reports", "reports/income-statement"];
  const allowed: Record<string, string[]> = { admin: [...books, "settings", ...always], accountant: [...books, ...always], cashier: ["transactions", "income", ...always], viewer: [...books, ...always], branchy: ["transactions", "income", "expenses", ...always] };
  for (const [role, pages] of Object.entries(allowed)) {
    const p = await open(browser, role), got: string[] = [];
    for (const path of all) {
      // A refused page redirects after the loading state has been sent, so wait for that to finish.
      await p.goto(`${b}/${path}`); await p.waitForLoadState("networkidle"); await expect(p.getByText("This page could not load")).toHaveCount(0);
      if (new URL(p.url()).pathname === `${b}/${path}`) got.push(path);
    }
    expect(got.sort(), role).toEqual([...pages].sort());
    expect((await p.request.get(`/api/export?business=${bid}&report=income-statement&format=pdf`)).status(), `${role} export`).toBe(role === "accountant" ? 200 : 403);
    await p.goto(`/b/${second}/dashboard`); await expect(p.getByText("Second sale")).toHaveCount(0); expect((await p.request.get(`/b/${second}/dashboard`)).status(), `${role} other business`).toBe(404);
    await p.context().close();
  }
});

test("each role can write only what it should, straight against the API", async () => {
  const can: Record<string, Record<string, boolean>> = {};
  for (const role of ["admin", "accountant", "cashier", "viewer", "branchy"]) {
    const x = await api(mail(role)), ok = (r: { error: unknown; data?: unknown }) => !r.error && !(Array.isArray(r.data) && !r.data.length);
    const income = await tx(x, bid, { type: "income", amount: 1, account_id: ids.bank, category_id: ids.sales }), expense = await tx(x, bid, { type: "expense", amount: 1, account_id: ids.bank, category_id: ids.rent });
    const contact = await x.from("customers").insert({ business_id: bid, name: `C ${role}` }), pay = await x.rpc("record_receivable_payment", { p_id: ids.ar, p_amount: 1, p_date: today, p_account: ids.bank, p_method: "cash", p_notes: "", p_key: randomUUID() });
    can[role] = {
      income: ok(income), expense: ok(expense), pay: ok(pay), contact: ok(contact), account: ok(await x.rpc("save_account", { p_business: bid, p_id: null, p: { name: `A ${role}`, type: "cash", opening_date: today } })),
      category: ok(await x.from("categories").insert({ business_id: bid, kind: "income", name: `K ${role}`, statement_group: "revenue" })), settings: ok(await x.from("businesses").update({ name: "Hacked" }).eq("id", bid).select("id")),
      invite: ok(await x.rpc("invite_member", { p_business: bid, p_email: "z@example.com", p_role: "admin" })), branch: ok(await x.from("branches").insert({ business_id: bid, name: `B ${role}` })), remove: ok(await x.rpc("delete_business", { p_business: bid, p_name: "Audit Satu" })), summary: ok(await x.rpc("report_summary", { p_business: bid, p_basis: "cash", p_from: today, p_to: today })),
      other: ok(await x.from("transactions").select("id").eq("business_id", second)) || ok(await tx(x, second, { type: "income", amount: 1, account_id: ids.bank2, category_id: ids.sales2 })), mix: ok(await tx(x, bid, { type: "income", amount: 1, account_id: ids.bank2, category_id: ids.sales })),
    };
    if (pay.data) await must(c.rpc("void_receivable_payment", { p_payment: pay.data as string }));
    for (const r of [income, expense]) if (r.data) await must(c.rpc("delete_transaction", { p_id: r.data as string }));
  }
  const none = { income: false, expense: false, pay: false, contact: false, account: false, category: false, settings: false, invite: false, branch: false, remove: false, summary: false, other: false, mix: false };
  expect(can).toEqual({
    admin: { ...none, income: true, expense: true, pay: true, contact: true, account: true, category: true, summary: true },
    accountant: { ...none, income: true, expense: true, pay: true, summary: true },
    cashier: { ...none, income: true }, viewer: { ...none, summary: true }, branchy: { ...none, income: true, expense: true },
  });
});

test("editing keeps a closed branch, and archived accounts are protected", async () => {
  await must(c.from("branches").update({ is_active: false }).eq("id", ids.Bandung).select());
  await page.goto(`${b}/transactions?view=${ids.bdg}`); await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog(page).getByLabel("Description").fill("Bandung sale edited"); await dialog(page).getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status").getByText("Changes saved.")).toBeVisible();
  expect(sql(`select branch_id from transactions where id='${ids.bdg}'`)).toBe(ids.Bandung);
  const id = await must(tx(c, bid, { type: "income", amount: 5000, account_id: ids.old, category_id: ids.sales, description: "Wallet sale" }));
  await must(tx(c, bid, { type: "transfer", amount: 5000, account_id: ids.old, to_account_id: ids.bank }));
  await must(c.rpc("archive_account", { p_id: ids.old, p_archive: true }));
  await page.goto(`${b}/transactions?view=${id}`); await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(dialog(page).getByLabel("Cash account").locator("option:checked")).toHaveText("Old wallet (archived)");
  await dialog(page).getByRole("button", { name: "Save changes" }).click(); await expect(dialog(page).getByText(/Old wallet is archived/)).toBeVisible();
  expect(sql(`select account_id from transactions where id='${id}'`)).toBe(ids.old);
});

test("amounts typed in other styles are read correctly", async () => {
  await page.goto(`${b}/income`); await page.getByRole("button", { name: "Add income" }).first().click();
  const amount = dialog(page).getByLabel("Amount"), hidden = dialog(page).locator("input[name=amount]");
  for (const [typed, shown, value] of [["1500000", "1.500.000", "1500000"], ["1.500.000", "1.500.000", "1500000"], ["1,500,000", "1.500.000", "1500000"], ["1500,505", "1.500,50", "1500.50"]]) { await amount.fill(typed); await expect(amount).toHaveValue(shown); await expect(hidden).toHaveValue(value); }
});

test("the PDF and Excel buttons download real files", async () => {
  for (const path of ["transactions", "reports/profit-loss"]) for (const kind of ["PDF", "Excel"]) {
    await page.goto(`${b}/${path}`); const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: kind, exact: true }).click()]);
    const body = readFileSync(await d.path()); expect(d.suggestedFilename()).toMatch(kind === "PDF" ? /\.pdf$/ : /\.xlsx$/);
    if (kind === "PDF") expect(body.subarray(0, 5).toString()).toBe("%PDF-"); else { const w = new ExcelJS.Workbook(); await w.xlsx.load(body as unknown as ArrayBuffer); expect(w.worksheets.length).toBeGreaterThan(0); }
  }
});

test("debt totals include more than 1,000 open invoices", async () => {
  const boss = sql(`select id from auth.users where email='${mail("boss")}'`);
  sql(`insert into receivables (business_id, customer_id, category_id, number, total_amount, issue_date, due_date, created_by) select '${second}', x.id, '${ids.sales2}', 'BULK-'||g, 1000, '${today}', '${today}', '${boss}' from (select private.upsert_customer('${second}','Bulk') id) x, generate_series(1,1500) g`);
  await page.goto(`/b/${second}/receivables`); await expect(page.locator("main dl")).toContainText("Rp1.500.000");
  await page.goto(`/b/${second}/reports/receivables`); await expect(page.getByRole("row", { name: /Total outstanding/ })).toContainText("Rp1.500.000");
});

test("a platform admin's own checkout uses only their own unused time", async () => {
  const boss = sql(`select id from auth.users where email='${mail("boss")}'`), other = await user("payer");
  sql(`insert into platform_admins values ('${boss}'); update subscriptions set plan_id=(select id from subscription_plans where code='pro'), price_paid=49000 where user_id='${boss}'`);
  sql(`insert into subscriptions (user_id, plan_id, price_paid, period_start, period_end) select '${other}', id, 49000, now(), now()+interval '30 days' from subscription_plans where code='pro'`);
  await page.goto(`${b}/subscription/checkout?plan=business`); await expect(page.locator("main dl")).toContainText(/−Rp4[89]\.\d{3}/); await expect(page.getByText(/more days/)).toHaveCount(0);
  sql(`delete from platform_admins where user_id='${boss}'; update subscriptions set plan_id=(select id from subscription_plans where code='enterprise'), price_paid=299000 where user_id='${boss}'`);
});

for (const [width, height] of [[320, 640], [360, 800], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) test(`layout fits at ${width}px`, async ({ browser }) => {
  const p = await open(browser, "boss", { viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 }), wide: string[] = [];
  const paths = ["dashboard", "transactions", "income", "expenses", "accounts", `accounts/${ids.bank}`, "receivables", "receivables?tab=contacts", "payables", "assets", "reports", "reports/profit-loss", "reports/receivables", "reports/consolidated", "ai", "employees", "settings", "settings?tab=categories", "settings?tab=branches", "settings?tab=activity", "subscription", "subscription/checkout?plan=enterprise", "help", "notifications"].map((x) => `${b}/${x}`);
  for (const path of [...paths, "/", "/pricing", "/terms", "/privacy", "/refunds", "/contact", "/register", "/account", "/onboarding?new=1"]) { await p.goto(path); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); const main = await p.evaluate((w) => document.documentElement.scrollWidth - w, width); if (Math.max(over, main) > 0) wide.push(`${path} +${Math.max(over, main)}px ${await p.evaluate((w) => [...document.querySelectorAll('main *')].filter((x) => x.getBoundingClientRect().right > w).map((x) => x.tagName + '.' + x.className).slice(0, 4).join(' | '), width)}`); }
  for (const [path, button] of [["income", "Add income"], ["transactions", "Transfer"], ["receivables", "Add receivable"], ["assets", "Add asset"], ["employees", "Invite employee"]]) {
    await p.goto(`${b}/${path}`); await p.getByRole("button", { name: button }).first().click(); const d = p.locator("dialog[open]").last(), box = (await d.boundingBox())!;
    if (box.x < 0 || box.x + box.width > width + 1 || box.y < 0 || box.y + box.height > height + 1 || (await d.evaluate((e) => e.scrollWidth - e.clientWidth)) > 0) wide.push(`${path} dialog ${JSON.stringify(box)} ${await d.evaluate((e) => [...e.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().left + e.clientWidth + 0.5).map((x) => x.tagName + '.' + x.className + ' ' + x.getBoundingClientRect().right).join(' | '))}`);
    if (width === 360) await p.screenshot({ path: `test-results/shots/dialog-${path}-360.png` });
  }
  if (width === 320 || width === 768) for (const x of ["dashboard", "transactions", "reports/profit-loss", "employees"]) { await p.goto(`${b}/${x}`); await p.waitForTimeout(300); await p.screenshot({ path: `test-results/shots/w${width}-${x.replace("/", "-")}.png`, fullPage: true }); }
  expect(wide).toEqual([]); await p.context().close();
});

test("data is still there in a new browser after logging out", async ({ browser }) => {
  await page.context().clearCookies(); const p = await open(browser, "boss"); await p.goto(`${b}/transactions`);
  await expect(p.getByRole("link", { name: /^Bandung sale/ })).toBeVisible(); await p.context().close();
});

test("legal pages name the business, open signed out, and are linked where people agree to them", async ({ browser }) => {
  const p = await (await browser.newContext()).newPage(); watch(p);
  for (const [path, title] of [["terms", "Syarat Layanan"], ["privacy", "Kebijakan Privasi"], ["refunds", "Kebijakan Refund"], ["contact", "Kontak dan pengaduan"]]) {
    expect((await p.goto(`/${path}`))!.status(), path).toBe(200);
    await expect(p.getByRole("heading", { level: 1, name: title })).toBeVisible(); await expect(p.locator("main")).toContainText(path === "terms" || path === "privacy" ? "PT Contoh Uji" : "halo@example.com");
    await p.screenshot({ path: `test-results/shots/legal-${path}.png`, fullPage: true });
  }
  await p.goto("/register"); await expect(p.getByRole("main").getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms"); await p.screenshot({ path: "test-results/shots/legal-register.png" });
  await page.goto(`${b}/subscription/checkout?plan=enterprise`); await expect(page.getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", "/refunds");
  await p.context().close();
});
