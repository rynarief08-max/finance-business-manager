# Finance Business Manager

Income, expenses, cash, debts, assets and reports for Indonesian businesses. Next.js, Supabase, Midtrans and Claude.

## Run it locally

You need Node 20.9 or later and Docker.

```bash
npm install
npx supabase start
cp .env.example .env.local
npm run dev
```

`supabase start` applies every migration and prints the URL, the publishable key and the secret key for `.env.local`. Local emails arrive at http://127.0.0.1:54324.

## Go live

1. **Supabase.** Create a project, then apply the schema:
   ```bash
   npx supabase link --project-ref YOUR_REF
   npx supabase db push
   ```
2. **Auth settings** (Supabase dashboard, Authentication):
   - Site URL: your domain. Redirect URLs: `https://your-domain/**`.
   - Keep email confirmation on, with a minimum password length of 8.
   - Paste `supabase/templates/confirm.html` into "Confirm signup" and `supabase/templates/recovery.html` into "Reset password". With the default templates the links work only in the browser that requested them.
   - Add your own SMTP server. Supabase's built-in mailer is for testing and sends only a few messages an hour.
   When Supabase is connected through Vercel's Storage tab, skip the two commands in step 1: each production build applies new migrations itself (`scripts/migrate.mjs`), and Vercel fills in the Supabase variables.
3. **Vercel.** Import the repository, add the environment variables below and deploy. `vercel.json` sets the Singapore region and the daily reminder job.
4. **Midtrans.** In Settings, Payment, set the notification URL to `https://your-domain/api/webhooks/midtrans`. Test with a sandbox key first.
5. **First platform admin.** Register normally, then run this in the Supabase SQL editor:
   ```sql
   insert into platform_admins (user_id) select id from auth.users where email = 'you@example.com';
   ```
   `/admin` then appears in the account menu. This access is separate from business roles, and the app has no way to grant it.

## Environment variables

| Name | Needed for | Secret |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Everything | no |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Everything | no |
| `NEXT_PUBLIC_SITE_URL` | Links in emails and payments | no |
| `SUPABASE_SECRET_KEY` | Uploads, payments, AI, rate limits, error log | **yes** |
| `MIDTRANS_SERVER_KEY` | Selling the full version | **yes** |
| `MIDTRANS_IS_PRODUCTION` | `true` for real payments, otherwise sandbox | no |
| `ANTHROPIC_API_KEY` | AI assistant | **yes** |
| `AI_MODEL` | Optional model override | no |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional invitation emails; without them owners copy the link | **yes** / no |
| `CRON_SECRET` | Daily due-date reminders | **yes** |

A feature with a missing key shows a message saying so. `/admin/health` lists what is configured. Rate limits are off when `SUPABASE_SECRET_KEY` is missing, so always set it in production.

## How the money works

- Balances change only inside database functions. Each one writes the transaction and its ledger entries together, and `account balance = sum of ledger entries` is checked on `/admin/health`.
- A transfer writes one credit and one debit and never counts as income or an expense. Asset purchases are their own type. Depreciation is not calculated.
- Every form sends a one-time key, so a repeated request returns the first result instead of posting twice.
- Cash basis counts payments on the day money moves. Accrual basis counts invoices and bills on their issue date. The cash flow statement is always built from the ledger.
- Permissions live in `private.denial()` (migration 2). RLS policies and every function use it: role, modules, branch, purchase and suspension.
- There is one product, the full version. The owner pays once, it covers all their businesses and it does not expire. It opens only when Midtrans itself confirms the payment.
- `subscription_plans` holds that product (`full`) and the limits of an account that has not bought it (`free`). Set the price and put it on sale in `/admin/product`. The AI limit is per month and keeps costing money after the sale, so choose it with the price in mind.

## Tests

```bash
npm run typecheck
```

```bash
npm run test:db
```

```bash
npm run build && npm run test:e2e -- --trace off
```

The database tests check calculations, permissions and billing. The browser tests cover the main user journeys, plus an audit of every link, button, role, download and screen size, against local Supabase, with local stand-ins for Midtrans and the AI provider. They refuse to run against a remote project.
