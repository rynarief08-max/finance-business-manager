// Local stand-ins for Midtrans Snap and the Anthropic API, used only by the tests.
import { createHash } from "node:crypto";
import { createServer } from "node:http";
const key = "SB-Mid-server-test", app = "http://localhost:3000", orders = new Map();
const read = async (r) => { let s = ""; for await (const c of r) s += c; return s ? JSON.parse(s) : {}; };
const sign = (o) => createHash("sha512").update(`${o.order_id}${o.status_code}${o.gross_amount}${key}`).digest("hex");
const notify = (o) => fetch(`${app}/api/webhooks/midtrans`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...o, signature_key: sign(o) }) });
createServer(async (req, res) => {
  const url = new URL(req.url, "http://x"), json = (b, s = 200) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(b)); };
  if (url.pathname === "/health") return json({ ok: true });
  if (url.pathname === "/snap/v1/transactions") {
    if (req.headers.authorization !== `Basic ${Buffer.from(`${key}:`).toString("base64")}`) return json({ error_messages: ["Access denied"] }, 401);
    const b = await read(req), id = b.transaction_details.order_id;
    orders.set(id, { order_id: id, transaction_id: `t-${id}`, gross_amount: `${b.transaction_details.gross_amount}.00`, transaction_status: "none", status_code: "201", payment_type: "bank_transfer", finish: b.callbacks.finish });
    return json({ token: id, redirect_url: `http://127.0.0.1:4010/pay/${id}` }, 201);
  }
  const m = /^\/(v2|pay|act)\/([^/]+)/.exec(url.pathname), o = m && orders.get(decodeURIComponent(m[2]));
  if (m && !o) return json({ status_code: "404", status_message: "Transaction doesn't exist." }, 404);
  if (m?.[1] === "v2") return o.transaction_status === "none" ? json({ status_code: "404" }, 404) : json(o);
  if (m?.[1] === "pay") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(`<h1>Test payment ${o.gross_amount}</h1><a href="/act/${o.order_id}?s=settlement">Pay</a> <a href="/act/${o.order_id}?s=pending">Leave unpaid</a> <a href="/act/${o.order_id}?s=quiet">Pay without webhook</a>`); }
  if (m?.[1] === "act") {
    const s = url.searchParams.get("s"); o.transaction_status = s === "quiet" ? "settlement" : s; o.status_code = s === "pending" ? "201" : "200";
    if (s !== "quiet") { const all = await Promise.all([notify(o), notify(o), notify(o)]); if (all.some((r) => !r.ok)) return json({ error: await all[0].text() }, 500); }
    res.writeHead(302, { Location: o.finish }); return res.end();
  }
  if (url.pathname === "/v1/messages") {
    const b = await read(req), last = b.messages.at(-1), msg = (content, stop_reason) => json({ id: "msg_1", type: "message", role: "assistant", model: b.model, content, stop_reason, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } });
    if (JSON.stringify(last.content).includes("make it fail")) return json({ type: "error", error: { type: "api_error", message: "test failure" } }, 400);
    if (typeof last.content === "string" || last.content[0].type === "text") return msg([{ type: "tool_use", id: "tu_1", name: "get_summary", input: { from: "2000-01-01", to: "2100-01-01", basis: "cash" } }], "tool_use");
    const t = last.content[0], raw = typeof t.content === "string" ? t.content : t.content[0].text;
    if (b.thread || b.messages.length < 3) return json({ type: "error", error: { type: "invalid_request_error", message: "expected the full conversation, without a thread" } }, 400);
    if (t.is_error) return msg([{ type: "text", text: `TOOL ERROR ${raw}` }], "end_turn");
    return msg([{ type: "text", text: `Tool result: income=${JSON.parse(raw).income} turns=${b.messages.length}` }], "end_turn");
  }
  json({ error: "not found" }, 404);
}).listen(4010, "127.0.0.1");
