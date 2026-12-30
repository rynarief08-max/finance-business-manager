import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import { api, dialog, login, mailLink, password, png, register, service, sql, url } from "./helpers";

test.describe.configure({ mode: "serial" });
const run = Date.now().toString(36), owner = `owner-${run}@example.com`, cashier = `cashier-${run}@example.com`, other = `other-${run}@example.com`;
let page: Page, bid = "", b = "";
const price = "Rp299.000", problems: string[] = [];
const watch = (p: Page) => { p.on("pageerror", (e) => problems.push(`${p.url()}: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d|status of 50[23]/.test(m.text())) problems.push(`${p.url()}: ${m.text()}`); }); };
const card = (name: string) => page.locator("main .card").filter({ has: page.getByText(name, { exact: true }) }).first();
const shot = (name: string, p = page, full = true) => p.screenshot({ path: `test-results/shots/${name}.png`, fullPage: full });
const go = (path: string) => page.goto(`${b}/${path}`);
const saved = (text: string | RegExp) => expect(page.getByRole("status").getByText(text)).toBeVisible();

test.beforeAll(async ({ browser }) => { sql("delete from private.rate_limits"); page = await (await browser.newContext({ acceptDownloads: true })).newPage(); watch(page); });
test.afterAll(() => { expect(problems, "browser console").toEqual([]); });

test("1. register, verify email and log in", async () => {
  await register(page, "Sari Dewi", owner);
  await expect(page).toHaveURL(/onboarding/);
  await page.context().clearCookies();
  await page.goto("/b/00000000-0000-0000-0000-000000000000/dashboard");
  await expect(page).toHaveURL(/login\?next=/);
  await login(page, owner, "wrong-pass1");
  await expect(page.getByText(/incorrect|do not match/i)).toBeVisible();
  await login(page, owner);
  await expect(page).toHaveURL(/onboarding/);
});

test("2-3. create a business, accounts, categories, opening balance and first entry", async () => {
  await page.getByLabel("Business name").fill("Toko Sari");
  await page.getByLabel("Business category").selectOption("Retail store");
  await page.getByLabel("Business type").selectOption("UMKM");
  await page.getByLabel("Address").fill("Jl. Merdeka 1, Bandung");
  await page.getByLabel("Phone number").fill("0812 3456 7890");
  await shot("onboarding");
  await page.getByRole("button", { name: "Create business" }).click();
  await page.getByRole("button", { name: "Bank account" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Choose your categories" })).toBeVisible();
  await page.getByLabel("New income category").fill("Workshops");
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await expect(page.getByLabel("Workshops")).toBeChecked();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("textbox", { name: "Cash", exact: true }).fill("1000000");
  await page.getByRole("textbox", { name: "Bank account", exact: true }).fill("5000000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Amount").fill("250000");
  await page.getByLabel("Description").fill("Sold 3 shirts");
  await page.getByLabel("Account").selectOption({ label: "Cash" });
  await page.getByRole("button", { name: "Save and open dashboard" }).click();
  await expect(page).toHaveURL(/\/b\/[0-9a-f-]+\/dashboard/);
  b = new URL(page.url()).pathname.replace("/dashboard", ""); bid = b.slice(3);
  await expect(card("Total income")).toContainText("250.000");
  await expect(card("Cash balance")).toContainText("6.250.000");
});

test("4-5. add income with a receipt, add an expense, edit and delete", async () => {
  await go("income");
  await page.getByRole("button", { name: "Add income" }).first().click();
  const d = dialog(page);
  await d.getByLabel("Amount").fill("1500000");
  await expect(d.getByLabel("Amount")).toHaveValue("1.500.000");
  await d.getByLabel("Description").fill("Wholesale order");
  await d.getByLabel("Category").selectOption({ label: "Product Sales" });
  await d.getByLabel("Cash account").selectOption({ label: "Bank account" });
  await d.getByLabel(/Customer/).fill("Budi");
  await d.locator("input[type=file]").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: png });
  await shot("income-form", page, false);
  await d.getByRole("button", { name: "Save income" }).click();
  await saved("Income recorded.");
  await page.getByRole("link", { name: "Wholesale order" }).click();
  const file = page.getByRole("link", { name: "receipt.png" });
  const res = await page.request.get((await file.getAttribute("href"))!);
  expect(res.headers()["content-type"]).toContain("image/png");
  await shot("income-detail", page, false);

  await go("expenses");
  await page.getByRole("button", { name: "Add expense" }).first().click();
  const e = dialog(page);
  await e.getByLabel("Amount").fill("350000");
  await e.getByLabel("Description").fill("PLN token");
  await e.getByLabel("Category").selectOption({ label: "Electricity" });
  await e.getByLabel("Cash account").selectOption({ label: "Cash" });
  await e.getByRole("button", { name: "Save expense" }).click();
  await saved("Expense recorded.");
  await page.getByRole("link", { name: "PLN token" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog(page).getByLabel("Amount").fill("400000");
  await dialog(page).getByRole("button", { name: "Save changes" }).click();
  await saved("Changes saved.");
  await go("accounts");
  await expect(page.getByText("7.350.000")).toBeVisible();
  await go("expenses");
  await page.getByRole("button", { name: "Add expense" }).first().click();
  const x = dialog(page);
  await x.getByLabel("Amount").fill("99000"); await x.getByLabel("Description").fill("Mistake"); await x.getByLabel("Category").selectOption({ label: "Internet" });
  await x.getByRole("button", { name: "Save expense" }).click();
  await page.getByRole("link", { name: "Mistake" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  await saved(/Transaction deleted/);
  await expect(page.getByRole("link", { name: "Mistake" })).toHaveCount(0);
});

test("6. transfers move money without changing income or expenses", async () => {
  await go("transactions");
  await page.getByRole("button", { name: "Transfer" }).click();
  const d = dialog(page);
  await d.getByLabel("Amount").fill("500000");
  await d.getByLabel("From account").selectOption({ label: "Bank account" });
  await d.getByLabel("To account").selectOption({ label: "Cash" });
  await d.getByRole("button", { name: "Transfer" }).click();
  await saved("Transfer recorded.");
  await go("dashboard");
  await expect(card("Total income")).toContainText("1.750.000");
  await expect(card("Total expenses")).toContainText("400.000");
  await expect(card("Net profit")).toContainText("1.350.000");
  await expect(card("Cash balance")).toContainText("7.350.000");
  await go("accounts");
  await expect(page.getByRole("listitem").filter({ hasText: "Cash" }).filter({ hasText: "1.350.000" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Bank account" }).filter({ hasText: "6.000.000" })).toBeVisible();
  await page.getByRole("link", { name: "Cash", exact: true }).click();
  await expect(page.getByRole("region", { name: "Account history" })).toContainText("1.350.000");
});

test("14a. a free account cannot use paid features on the server", async () => {
  await go("receivables");
  await expect(page.getByText("Receivables are part of the full version")).toBeVisible();
  const c = await api(owner);
  const r = await c.rpc("save_receivable", { p_business: bid, p_id: null, p: { contact_name: "X", total_amount: 1, issue_date: "2026-01-01", due_date: "2026-01-02" }, p_key: randomUUID() });
  expect(r.error?.message).toMatch(/full version/);
  expect((await page.request.get(`/api/export?business=${bid}&report=transactions&format=xlsx`)).status()).toBe(403);
  await go("employees"); await expect(page.getByText("Team members are part of the full version")).toBeVisible();
  await go("ai"); await expect(page.getByText("The AI assistant is part of the full version")).toBeVisible();
  await go("dashboard"); await expect(page.getByText(/are part of the full version/)).toBeVisible();
});

test("14b. the full version opens only after a verified payment", async () => {
  sql("update subscription_plans set is_active = false where code='full'");
  await page.goto("/pricing"); await expect(page.getByText("The price will be announced soon")).toBeVisible();
  await go("subscription/checkout"); await expect(page).toHaveURL(/subscription$/); await expect(page.getByText("Not for sale yet")).toBeVisible();
  sql("update subscription_plans set is_active = true where code='full'");
  await page.goto("/pricing"); await expect(page.getByText("Paid once. No monthly fee.")).toBeVisible(); await shot("pricing");
  await go("subscription"); await shot("subscription-free");
  await page.getByRole("link", { name: "Buy the full version" }).click();
  await expect(page.getByText(price).first()).toBeVisible(); await expect(page.getByText(/There is no monthly fee/)).toBeVisible();
  await shot("checkout");
  for (const width of [320, 360, 768, 1024, 1920]) for (const path of ["subscription", "subscription/checkout"]) {
    await page.setViewportSize({ width, height: 800 }); await go(path); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}px`).toBeLessThanOrEqual(0);
    if (width === 320) await shot(`narrow-${path.replace("/", "-")}`);
  }
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("link", { name: "Leave unpaid" }).click();
  await expect(page.getByText(/We are waiting for Midtrans/)).toBeVisible();
  const order = new URL(page.url()).searchParams.get("order")!;
  // A forged notification must change nothing.
  const forged = await page.request.post("/api/webhooks/midtrans", { data: { order_id: order, status_code: "200", gross_amount: "299000.00", transaction_status: "settlement", signature_key: "00" } });
  expect(forged.status()).toBe(401);
  await page.getByRole("button", { name: "Check payment" }).click();
  await saved("The payment has not arrived yet.");
  expect(sql(`select status from invoices where order_id='${order}'`)).toBe("pending");
  await page.goto(`http://127.0.0.1:4010/pay/${order}`);
  await page.getByRole("link", { name: "Pay", exact: true }).click(); // sends the same webhook three times at once
  await expect(page.getByText("Payment received. The full version is active.")).toBeVisible();
  expect(sql(`select count(*) from subscriptions s join invoices i on i.subscription_id=s.id where i.order_id='${order}' and s.period_end is null`)).toBe("1");
  await expect(page.getByText("You own the full version")).toBeVisible(); await shot("subscription-owned");
  await go("subscription/checkout"); await expect(page).toHaveURL(/subscription$/); // nothing left to buy
  await page.getByRole("link", { name: /^FBM-/ }).first().click();
  await expect(page.getByRole("heading", { name: /^Invoice/ })).toBeVisible(); await expect(page.getByText("Full version, one-time payment")).toBeVisible(); await shot("invoice");
});

test("14c. a payment whose notification is lost is picked up by checking", async () => {
  sql(`update invoices set status='refunded' where user_id=(select id from auth.users where email='${owner}'); update subscriptions set status='refunded' where user_id=(select id from auth.users where email='${owner}')`);
  await go("subscription/checkout"); await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("link", { name: "Pay without webhook" }).click();
  await page.getByRole("button", { name: "Check payment" }).click();
  await expect(page.getByText("Payment received. The full version is active.").first()).toBeVisible();
  await expect(page.getByText("You own the full version")).toBeVisible();
});

test("7-8. receivable and payable payments, and no duplicates", async () => {
  await go("receivables");
  await page.getByRole("button", { name: "Add receivable" }).first().click();
  let d = dialog(page);
  await d.getByLabel("Customer").fill("PT Maju"); await d.getByLabel(/Invoice number/).fill("INV-1"); await d.getByLabel("Total amount").fill("1000000");
  await d.getByLabel("Category").selectOption({ label: "Product Sales" });
  await d.getByRole("button", { name: "Save receivable" }).click(); await saved("Receivable added.");
  await go("dashboard");
  await expect(card("Total income")).toContainText("1.750.000"); // unpaid invoices are not cash income
  await expect(card("Total receivables")).toContainText("1.000.000");
  await go("receivables");
  await page.getByRole("link", { name: "PT Maju" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  d = dialog(page);
  await d.getByLabel("Amount").fill("600000"); await d.getByLabel("Received in").selectOption({ label: "Cash" });
  await d.getByRole("button", { name: "Record payment" }).dblclick();
  await expect(page.locator("dialog[open]").getByText("400.000").first()).toBeVisible();
  await shot("receivable-detail", page, false);

  await go("payables");
  await page.getByRole("button", { name: "Add bill" }).first().click();
  d = dialog(page);
  await d.getByLabel("Supplier").fill("CV Kain"); await d.getByLabel(/Bill number/).fill("B-1"); await d.getByLabel("Total amount").fill("300000");
  await d.getByLabel("Category").selectOption({ label: "Inventory Purchases" });
  await d.getByRole("button", { name: "Save bill" }).click(); await saved("Bill added.");
  await page.getByRole("link", { name: "CV Kain" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  d = dialog(page); await d.getByLabel("Amount").fill("100000"); await d.getByLabel("Paid from").selectOption({ label: "Bank account" });
  await d.getByRole("button", { name: "Record payment" }).click();
  await expect(page.locator("dialog[open]").getByText("200.000").first()).toBeVisible();

  // Eight identical requests at once, then two different ones that together exceed what is owed.
  const c = await api(owner), acc = sql(`select id from financial_accounts where business_id='${bid}' and name='Cash'`), today = sql("select (now() at time zone 'Asia/Jakarta')::date");
  const make = await c.rpc("save_receivable", { p_business: bid, p_id: null, p: { contact_name: "Race", total_amount: 1000, issue_date: today, due_date: today, category_id: sql(`select id from categories where business_id='${bid}' and name='Product Sales'`) }, p_key: randomUUID() });
  expect(make.error).toBeNull();
  const pay = (amount: number, key: string) => c.rpc("record_receivable_payment", { p_id: make.data, p_amount: amount, p_date: today, p_account: acc, p_method: "cash", p_notes: "", p_key: key });
  const same = randomUUID(), all = await Promise.all(Array.from({ length: 8 }, () => pay(400, same)));
  expect(new Set(all.map((r) => r.data)).size).toBe(1);
  expect(sql(`select count(*)||' '||sum(amount) from receivable_payments where receivable_id='${make.data}'`)).toBe("1 400.00");
  const two = await Promise.all([pay(500, randomUUID()), pay(500, randomUUID())]);
  expect(two.filter((r) => r.error).length).toBe(1);
  for (const id of sql(`select id from receivable_payments where receivable_id='${make.data}'`).split("\n")) expect((await c.rpc("void_receivable_payment", { p_payment: id })).error).toBeNull();
  expect((await c.rpc("delete_receivable", { p_id: make.data })).error).toBeNull();
});

test("assets are kept apart from expenses", async () => {
  await go("assets");
  await page.getByRole("button", { name: "Add asset" }).first().click();
  const d = dialog(page);
  await d.getByLabel("Asset name").fill("Sewing machine"); await d.getByRole("textbox", { name: "Purchase price", exact: true }).fill("2000000"); await d.getByLabel(/Paid from/).selectOption({ label: "Bank account" });
  await d.getByRole("button", { name: "Save asset" }).click(); await saved("Asset added.");
  await shot("assets");
  await go("dashboard");
  await expect(card("Total income")).toContainText("2.350.000");
  await expect(card("Total expenses")).toContainText("500.000");
  await expect(card("Net profit")).toContainText("1.850.000");
  await expect(card("Cash balance")).toContainText("5.850.000");
  await expect(card("Total receivables")).toContainText("400.000");
  await expect(card("Total payables")).toContainText("200.000");
  await shot("dashboard-business");
});

test("9 and 13. every report opens and downloads as PDF and Excel", async () => {
  await go("reports"); await shot("reports");
  const links = await page.locator(`main a[href^="${b}/reports/"]`).evaluateAll((a) => a.map((x) => x.getAttribute("href")!));
  expect(links.length).toBeGreaterThanOrEqual(10);
  for (const href of links) {
    await page.goto(href);
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    if (href.includes("consolidated")) continue;
    const slug = href.split("/").pop()!.split("?")[0];
    await shot(`report-${slug}`);
    for (const kind of ["PDF", "Excel"]) {
      const link = await page.getByRole("link", { name: kind, exact: true }).getAttribute("href");
      const r = await page.request.get(link!), body = await r.body();
      expect(r.status(), `${slug} ${kind}`).toBe(200);
      if (kind === "PDF") expect(body.subarray(0, 5).toString()).toBe("%PDF-");
      else { const w = new ExcelJS.Workbook(); await w.xlsx.load(body as unknown as ArrayBuffer); expect(w.worksheets.length).toBeGreaterThan(0); }
    }
  }
  await page.goto(`${b}/reports/income-statement?basis=accrual`);
  await expect(page.getByText(/Accrual basis/).filter({ visible: true }).first()).toBeVisible();
  await expect(page.locator("main")).toContainText("2.050.000"); // 2.750.000 invoiced and sold, 700.000 billed and spent
  await page.goto(`${b}/reports/income-statement?basis=cash`);
  await expect(page.locator("main")).toContainText("1.850.000");
  const x = await page.request.get(`/api/export?business=${bid}&report=transactions&format=xlsx`), w = new ExcelJS.Workbook();
  await w.xlsx.load((await x.body()) as unknown as ArrayBuffer);
  const cells: unknown[] = []; w.eachSheet((s) => s.eachRow((r) => r.eachCell((c) => { cells.push(c.value); })));
  expect(cells).toContain("Wholesale order"); expect(cells).toContain(1500000);
});

test("AI answers come from tool results, and failures do not use quota", async () => {
  await go("ai");
  await page.getByLabel("Your question").fill("How much did I earn?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Tool result: income=2350000")).toBeVisible();
  await expect(page.getByText(/99 of 100 questions left/)).toBeVisible();
  await page.getByLabel("Your question").fill("make it fail");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/did not count towards your quota/)).toBeVisible();
  await page.reload(); await expect(page.getByText(/99 of 100 questions left/)).toBeVisible();
  await shot("ai");
});

test("10-11. invite an employee and enforce the cashier role", async ({ browser }) => {
  await go("employees");
  await page.getByRole("button", { name: "Invite employee" }).click();
  await dialog(page).getByLabel("Email address").fill(cashier);
  await dialog(page).getByRole("button", { name: "Create invitation" }).click();
  const link = (await dialog(page).getByText(/\/invite\//).textContent())!;
  await shot("invite", page, false);
  await dialog(page).getByRole("button", { name: "Done" }).click();
  const ctx = await browser.newContext(), p = await ctx.newPage(); watch(p);
  await p.goto(link); await expect(p).toHaveURL(/login/);
  await p.getByRole("link", { name: "Create an account" }).click();
  await p.waitForURL(/register/);
  await register(p, "Budi Kasir", cashier, p.url());
  await expect(p.getByRole("heading", { name: "Join Toko Sari" })).toBeVisible();
  await p.getByRole("button", { name: "Accept invitation" }).click();
  await expect(p).toHaveURL(new RegExp(`${b}/income`));
  const nav = p.getByRole("navigation", { name: "Main" }).first();
  await expect(nav.getByRole("link", { name: "Income" })).toBeVisible();
  for (const hidden of ["Dashboard", "Expenses", "Financial Reports", "Employees", "Subscription"]) await expect(nav.getByRole("link", { name: hidden })).toHaveCount(0);
  await expect(p.getByText("Wholesale order")).toHaveCount(0);
  await p.getByRole("button", { name: "Add income" }).first().click();
  const d = dialog(p); await d.getByLabel("Amount").fill("10000"); await d.getByLabel("Description").fill("Cashier sale"); await d.getByLabel("Category").selectOption({ label: "Product Sales" });
  await d.getByRole("button", { name: "Save income" }).click();
  await expect(p.getByRole("link", { name: "Cashier sale" })).toBeVisible();
  for (const path of ["dashboard", "expenses", "reports", "settings", "employees", "subscription"]) { await p.goto(`${b}/${path}`); await expect(p, path).not.toHaveURL(new RegExp(`${path}$`)); }
  const c = await api(cashier);
  expect((await c.from("financial_accounts").select("id")).data).toEqual([]);
  expect((await c.from("receivables").select("id")).data).toEqual([]);
  expect((await c.rpc("report_summary", { p_business: bid, p_basis: "cash", p_from: "2026-01-01", p_to: "2026-12-31" })).error).not.toBeNull();
  // Removing the entry again keeps later totals simple.
  await go("income"); await page.getByRole("link", { name: "Cashier sale" }).click(); await page.getByRole("button", { name: "Delete", exact: true }).click(); await dialog(page).getByRole("button", { name: "Delete", exact: true }).click(); await saved(/deleted/);
  await go("employees"); await shot("employees");
  await page.getByRole("button", { name: "Edit access" }).click(); await dialog(page).getByLabel("Role").selectOption("viewer"); await dialog(page).getByLabel("Payables").uncheck(); await dialog(page).getByRole("button", { name: "Save access" }).click(); await saved("Access updated.");
  await p.goto(`${b}/dashboard`); await expect(p.getByText("Net profit").first()).toBeVisible();
  await expect(p.getByRole("button", { name: /Add income/ })).toHaveCount(0);
  await p.goto(`${b}/payables`); await expect(p).not.toHaveURL(/payables/);
  await page.getByRole("button", { name: "Remove" }).click(); await dialog(page).getByRole("button", { name: "Remove" }).click(); await saved("Removed from the team.");
  await p.goto(`${b}/dashboard`); await expect(p.getByText("Net profit")).toHaveCount(0);
  await ctx.close();
});

test("other tenants see nothing", async ({ browser }) => {
  const ctx = await browser.newContext(), p = await ctx.newPage();
  await register(p, "Orang Lain", other);
  await p.goto(`${b}/dashboard`); await expect(p.getByText("Toko Sari")).toHaveCount(0);
  const c = await api(other);
  for (const t of ["businesses", "transactions", "financial_accounts", "ledger_entries", "receivables", "customers", "assets", "invoices", "subscriptions", "activity_logs", "ai_usage_logs", "transaction_attachments", "error_logs", "payment_events"]) expect((await c.from(t).select("*")).data ?? [], t).toEqual([]);
  const att = sql(`select id from transaction_attachments where business_id='${bid}' limit 1`);
  expect((await p.request.get(`/api/files?kind=transaction&id=${att}`)).status()).toBeGreaterThanOrEqual(400);
  expect((await p.request.post("/api/ai", { data: { business: bid, question: "How much profit?" } })).status()).toBe(404);
  expect((await p.request.get("/api/cron/daily")).status()).toBe(401);
  expect((await p.request.get("/admin")).status()).toBe(404);
  // Direct writes that would forge money, plans or admin rights.
  expect((await c.from("subscriptions").insert({ user_id: (await c.auth.getUser()).data.user!.id })).error).not.toBeNull();
  expect((await c.from("platform_admins").insert({ user_id: (await c.auth.getUser()).data.user!.id })).error).not.toBeNull();
  expect((await c.rpc("apply_invoice_payment", { p_order: "x", p_status: "paid", p_amount: 1, p_event_key: "x", p_txn: "x", p_type: "x", p_payload: {} })).error).not.toBeNull();
  expect(url).toContain("127.0.0.1");
  await ctx.close();
});

test("12. switch between businesses with separate records", async () => {
  await page.goto("/onboarding?new=1");
  await page.getByRole("button", { name: "Explore the demo" }).click();
  await expect(page.getByText("Demo workspace.")).toBeVisible();
  await expect(page.getByText("Wholesale order")).toHaveCount(0);
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await page.waitForTimeout(500);
  await shot("dashboard-demo"); await page.screenshot({ path: "test-results/shots/landing-source.png" });
  await page.getByRole("button", { name: "Yearly" }).click(); await page.getByRole("button", { name: "Monthly" }).click(); await shot("dashboard-demo-monthly");
  await page.getByLabel("Period").selectOption({ label: "Last month" }); await expect(page).toHaveURL(/range=/);
  await page.getByRole("button", { name: "Switch business" }).click();
  await page.getByRole("link", { name: /Toko Sari/ }).click();
  await expect(card("Total income")).toContainText("2.350.000");
});

test("settings, notifications, help and account", async () => {
  await go("settings");
  await page.getByLabel("Monthly profit target").fill("3000000"); await page.getByRole("button", { name: "Save settings" }).click(); await saved("Settings saved.");
  await page.locator("input[type=file]").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png }); await saved(/logo is updated/);
  await expect(page.getByAltText("Current logo")).toBeVisible(); await shot("settings");
  await go("settings?tab=categories"); await page.getByRole("button", { name: "Add category" }).last().click(); await dialog(page).getByLabel("Name").fill("Packaging"); await dialog(page).getByRole("button", { name: "Save" }).click(); await saved("Category added.");
  await shot("settings-categories");
  await go("settings?tab=activity"); await expect(page.getByRole("region", { name: "Activity log" })).toContainText("Packaging"); await shot("activity");
  await go("notifications"); await shot("notifications"); await page.getByRole("main").getByRole("button", { name: "Mark all as read" }).click(); await expect(page.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
  await go("help"); await page.getByRole("button", { name: "Contact support" }).click(); await dialog(page).getByLabel("Subject").fill("Question about reports"); await dialog(page).getByLabel("Message").fill("How do I print?"); await dialog(page).getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("link", { name: /Question about reports/ })).toBeVisible(); await shot("help");
  await page.goto("/account"); await page.getByLabel("Phone number").fill("0811"); await page.getByRole("button", { name: "Save profile" }).click(); await saved("Profile saved."); await shot("account");
  await page.getByLabel("Current password").fill("nope"); await page.locator("input[name=password]").fill("Rahasia456"); await page.getByLabel("Repeat new password").fill("Rahasia456"); await page.getByRole("button", { name: "Change password" }).click(); await expect(page.getByText("Your current password is incorrect.")).toBeVisible();
});

test("18. platform admin", async () => {
  expect((await page.request.get("/admin")).status()).toBe(404); // a business owner is not a platform admin
  sql(`insert into platform_admins (user_id) select id from auth.users where email='${owner}'`);
  for (const p of ["", "/users", "/businesses", "/purchases", "/product", "/payments", "/tickets", "/activity", "/health"]) { await page.goto(`/admin${p}`); await expect(page.locator("main h1")).toBeVisible(); await shot(`admin${p.replace("/", "-")}`); }
  await page.goto(`/admin/users?q=${other}`); await page.getByRole("button", { name: "Suspend" }).click(); await dialog(page).getByLabel(/Reason/).fill("Test"); await dialog(page).getByRole("button", { name: "Suspend account" }).click(); await saved("Account suspended.");
  const c = await api(other); expect((await c.rpc("create_business", { p: { name: "x", category: "x", business_type: "x" } })).error).not.toBeNull();
  await page.getByRole("button", { name: "Restore" }).click(); await saved("Account restored.");
  await page.goto("/admin/tickets"); await page.getByRole("link", { name: "Question about reports" }).first().click();
  await dialog(page).getByLabel("Status").selectOption("resolved"); await saved("Status updated.");
  await page.goto("/admin/product"); await page.getByRole("button", { name: "Save full version" }).click(); await saved(/^Saved\./);
  const cron = await page.request.get("/api/cron/daily", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }); expect(cron.status()).toBe(200);
});

test("a refund closes the paid features and keeps the records", async () => {
  const mine = `user_id=(select id from auth.users where email='${owner}')`;
  sql(`update subscriptions set status='refunded', period_end=now() where ${mine} and status='active'`);
  await go("receivables"); await expect(page.getByText("These records are read-only until the full version is bought.")).toBeVisible(); await expect(page.getByRole("button", { name: "Add receivable" })).toHaveCount(0);
});

test("15. mobile layout", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, storageState: await page.context().storageState() }), p = await ctx.newPage(); watch(p);
  const demo = sql(`select id from businesses where is_demo and owner_id=(select id from auth.users where email='${owner}')`);
  for (const path of ["/", "/pricing", "/account", "/admin", ...["dashboard", "transactions", "income", "expenses", "accounts", "receivables", "payables", "assets", "reports", "reports/income-statement", "ai", "employees", "settings", "settings?tab=categories", "subscription", "help", "notifications", `accounts/${sql(`select id from financial_accounts where business_id='${demo}' limit 1`)}`].map((x) => `/b/${demo}/${x}`)]) {
    await p.goto(path);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - 375);
    expect(over, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    if (/transactions|income$|expenses|receivables|payables|accounts/.test(path) && path.startsWith("/b/")) expect(await p.locator("main [role=region]").evaluateAll((r) => Math.max(0, ...r.map((x) => x.scrollWidth - x.clientWidth))), `${path} table is cut off`).toBeLessThanOrEqual(0);
    if (/^\/$|receivables|dashboard|transactions|income-statement|subscription|pricing/.test(path)) await shot(`mobile-${path.split("/").pop() || "home"}`, p);
  }
  await p.goto(`/b/${demo}/dashboard`); await p.getByRole("button", { name: "Open menu" }).click(); await p.waitForTimeout(300); await shot("mobile-menu", p, false);
  await p.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Cash Accounts" }).click(); await expect(p).toHaveURL(/accounts/);
  await ctx.close();
});

test("reset a forgotten password and log out", async () => {
  await page.goto("/home"); await page.getByRole("button", { name: "Your account" }).click(); await page.getByRole("button", { name: "Log out" }).click(); await expect(page).toHaveURL(/login/);
  await page.goto("/forgot-password"); await page.getByLabel("Email").fill(owner); await page.getByRole("button", { name: "Send reset link" }).click(); await expect(page.getByText("Check your email")).toBeVisible();
  await page.goto(await mailLink(owner, "type=recovery"));
  await page.locator("input[name=password]").fill(`${password}x`); await page.getByLabel("Repeat new password").fill(`${password}x`); await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).not.toHaveURL(/reset-password/);
  void service;
});
