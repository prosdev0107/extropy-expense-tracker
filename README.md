# Personal Expense Tracker + AI Smart Assistant

A fullstack expense-tracking application with a conversational AI assistant. Users log expenses by category and date, view spending reports, and ask natural-language questions about their data (e.g. *"What were my top spending categories last month?"*).

**Stack:** React 18, TypeScript, Vite · AWS Lambda, API Gateway · DynamoDB · pnpm monorepo · Deployed on AWS.

Live Demo: 
frontend - http://extropy-expense-tracker-web.s3-website-us-east-1.amazonaws.com/
api - https://f8l2uu3j68.execute-api.us-east-1.amazonaws.com

Repo:
https://github.com/prosdev0107/extropy-expense-tracker

---

## In a Nutshell

- **Expense tracker:** Sign up, log expenses (amount, description, category, date), edit/delete, filter by date and category. Predefined + custom categories. **Budget per category** (set on Categories page; Report shows spent vs budget and “over” when exceeded). Monthly totals and spending breakdown by category (charts).
- **AI assistant:** Chat interface backed by an LLM (OpenAI). Your data is injected as context so the assistant answers questions about *your* spending. Clear error handling when the AI is unavailable. *(Streaming responses can be added via Lambda response streaming for incremental display.)*
- **Deliverables:** Public GitHub repo, live app URL, README with setup and architecture. Optional short video walkthrough.

---

## Prerequisites

Install these before following the setup:

| Tool | Version / notes |
|------|------------------|
| **Node.js** | 20 or later — [nodejs.org](https://nodejs.org). Check with `node -v`. |
| **pnpm** | 9.x — `npm install -g pnpm` or see [pnpm.io](https://pnpm.io). Check with `pnpm -v`. |
| **Git** | For cloning the repo. |
| **AWS CLI** | Optional for local dev; **required for deploy**. [Install AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html). Configure credentials (e.g. `aws configure` or env vars in `.env.dev` / `.env.prod`) so the Serverless Framework can deploy. |

---

## Setup (step-by-step)

1. **Clone and install**
   ```bash
   git clone <GitHub repo URL>
   cd <repo-directory>
   pnpm install
   ```

2. **Place env files** (see [Environment configuration](#environment-configuration) for the full table)
   - **API:** In `apps/api`, copy `env.dev.example` → `.env.dev` (local) and/or `env.prod.example` → `.env.prod` (deploy). Fill in `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`. For production, set `JWT_SECRET` and `OPENAI_API_KEY` in `.env.prod`.
   - **Web:** In `apps/web`, copy `env.development.example` → `.env.development` (local) and/or `env.production.example` → `.env.production` (production). For local dev, `VITE_API_URL` can be left empty (defaults to `http://localhost:3000`). For production build, set `VITE_API_URL` to your deployed API base URL (no trailing slash).
   - Do **not** commit `.env.dev`, `.env.prod`, `.env.development`, or `.env.production`.

3. **Run locally** (API + web)
   - From repo root: **`pnpm run dev`** — starts the API at http://localhost:3000 and the web app at http://localhost:5173. The web app uses `VITE_API_URL` (default http://localhost:3000).
   - API only: from `apps/api`, `pnpm run dev`. Web only: from `apps/web`, `pnpm run dev` (or root `pnpm --filter web run dev`).

4. **Deploy** (see [Deploy](#deploy) for full steps)
   - Deploy API first from `apps/api`: `pnpm run deploy` (uses `.env.prod`). Note the API base URL from the output.
   - Set `VITE_API_URL` and `DEPLOY_BUCKET` in `apps/web/.env.production`, then from root run `pnpm run deploy` (or `pnpm --filter web run deploy` for web only).

---

## Environment configuration

### Where each env file goes

| Copy from | Place at | When used |
|-----------|----------|-----------|
| `apps/api/env.dev.example` | `apps/api/.env.dev` | Running API locally (`pnpm run dev`) |
| `apps/api/env.prod.example` | `apps/api/.env.prod` | Deploying API to production (`pnpm run deploy`) |
| `apps/web/env.development.example` | `apps/web/.env.development` | Running web app locally |
| `apps/web/env.production.example` | `apps/web/.env.production` | Building for production and deploying web app |

Do **not** commit `.env.dev`, `.env.prod`, `.env.development`, or `.env.production` (they may contain secrets). The `*\.example` files are safe to commit.

### Variables reference

| Variable | App | Env file | Description | Required |
|----------|-----|----------|-------------|----------|
| `AWS_ACCESS_KEY_ID` | API | `.env.dev`, `.env.prod` | AWS access key for Lambda/DynamoDB and deploy | Yes (for run/deploy) |
| `AWS_SECRET_ACCESS_KEY` | API | `.env.dev`, `.env.prod` | AWS secret key | Yes (for run/deploy) |
| `AWS_REGION` | API | `.env.dev`, `.env.prod` | AWS region (e.g. `us-east-1`) | Yes |
| `JWT_SECRET` | API | `.env.dev`, `.env.prod` | Secret for signing/verifying JWTs; use a strong value in prod | Optional in dev (has default); **required** in prod |
| `OPENAI_API_KEY` | API | `.env.dev`, `.env.prod` | OpenAI API key for the AI assistant | Optional; if missing, `/ai/chat` returns 502 with a clear message |
| `VITE_API_URL` | Web | `.env.development`, `.env.production` | API base URL (no trailing slash) | Optional in dev (defaults to `http://localhost:3000`); set for prod build |
| `DEPLOY_BUCKET` | Web | `.env.production` | S3 bucket name for frontend deploy | Required only when running `pnpm run deploy` for the web app |

Table names (`USERS_TABLE`, `EXPENSES_TABLE`, `CATEGORIES_TABLE`) are set by the Serverless Framework at deploy time from `serverless.yml`; you do not put them in env files.

### Graceful failure when variables are missing

- **API:** If DynamoDB table names are missing (misconfiguration), endpoints return **400** with a clear “Server misconfiguration” message. If `OPENAI_API_KEY` is missing, `POST /ai/chat` returns **502** with a message like “Assistant is not configured”.
- **Web:** If `VITE_API_URL` is unset, the app uses `http://localhost:3000`. If `DEPLOY_BUCKET` is missing when you run the deploy script, the script exits with a **helpful message** telling you to set it in `.env.production`.

---

## Deploy

### API (Lambda + API Gateway)

From `apps/api`:

- **Deploy:** `pnpm run deploy` — loads `.env.prod` via serverless-dotenv-plugin (stage `prod`), deploys. Set `JWT_SECRET` and `OPENAI_API_KEY` in `.env.prod`. Note the **API base URL** in the deploy output (e.g. `https://xxxxxx.execute-api.us-east-1.amazonaws.com`). The URL stays the same as long as you use the same stage and do not run `serverless remove`.

### Frontend (S3 — fast and simple)

**Recommended:** S3 static website. Same idea as API: set env, run deploy.

1. **One-time setup**
   - Create S3 bucket: `aws s3 mb s3://YOUR-BUCKET-NAME --region us-east-1`
   - Enable static website (SPA): `aws s3 website s3://YOUR-BUCKET-NAME --index-document index.html --error-document index.html`
   - Make bucket public: add bucket policy allowing `s3:GetObject` for `arn:aws:s3:::YOUR-BUCKET-NAME/*` (see [AWS static hosting](https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html)).
2. **Set env**
   - In `apps/web/.env.production`: set `VITE_API_URL=<your API base URL>` (no trailing slash) and `DEPLOY_BUCKET=YOUR-BUCKET-NAME`. Copy from `env.production.example` if needed. Use the same AWS credentials as the API.
3. **Deploy**
   - From root: `pnpm run deploy` (deploys both API and web) or `pnpm --filter web run deploy` (web only).
   - Or from `apps/web`: `pnpm run deploy`.
   Builds and syncs `dist/` to S3. App URL: `http://YOUR-BUCKET-NAME.s3-website-us-east-1.amazonaws.com` (or your region). Add CloudFront later if you want HTTPS.

After deploy, set the **Live app URL** and **API base URL** in [Deliverables](#deliverables) below.

---

## Troubleshooting

| Issue | What to check |
|-------|----------------|
| **API won’t start locally** | Ensure `apps/api/.env.dev` exists (copy from `env.dev.example`) and contains `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`. Without valid AWS credentials, serverless-offline may fail. |
| **Port 3000 or 5173 already in use** | Stop the other process using that port, or change the API port in `apps/api/serverless.yml` under `serverless-offline.httpPort` and set `VITE_API_URL` in the web app to match. |
| **Web app can’t reach the API** (network/CORS errors) | For local dev, set `VITE_API_URL=http://localhost:3000` in `apps/web/.env.development` (no trailing slash). Ensure the API is running. CORS is enabled in the API for all origins; if you still see CORS errors, confirm the request URL matches the API base. |
| **“Server misconfiguration” or 400 from API** | Table names are set by Serverless at deploy; locally they come from `serverless.yml` (custom section). If you see this after a fresh deploy, re-run deploy or check CloudFormation for the DynamoDB tables. |
| **AI chat returns 502 “Assistant is not configured”** | Set `OPENAI_API_KEY` in `apps/api/.env.dev` (local) or `.env.prod` (deployed). Get a key from [OpenAI API keys](https://platform.openai.com/api-keys). Redeploy the API after changing `.env.prod`. |
| **Deploy fails: missing credentials** | Configure AWS: `aws configure` or set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` in `apps/api/.env.prod`. The dotenv plugin loads it when you run deploy with `--stage prod`. |
| **Web deploy fails: “Set DEPLOY_BUCKET”** | Add `DEPLOY_BUCKET=your-bucket-name` to `apps/web/.env.production`. Create the S3 bucket first and enable static website hosting (see [Deploy](#deploy)). |
| **Wrong Node or pnpm version** | Use Node 20+ (`node -v`) and pnpm 9.x (`pnpm -v`). If you use `nvm`, run `nvm use` in the repo if an `.nvmrc` is present. |

---

## Deliverables

Fill these in when the repo and deployments are public:

| Item | Value |
|------|--------|
| **GitHub repo URL** | `https://github.com/<org>/<repo>` *(replace with your public repo URL)* |
| **Live app URL** | `https://<your-app-domain>` *(e.g. CloudFront or Amplify URL)* |
| **API base URL** | `https://<api-id>.execute-api.<region>.amazonaws.com` *(from `serverless deploy` output)* |

---

## User flows (all scenarios)

### 1. Authentication

| Scenario | Steps | Outcome |
|----------|--------|---------|
| **Sign up** | User opens app → chooses "Sign up" → enters email + password (and confirm password if required) → submits. | Account created; user is logged in and redirected to main app (e.g. dashboard or expenses). |
| **Log in** | User opens app → chooses "Log in" → enters email + password → submits. | JWT issued; user is logged in and redirected to main app. |
| **Log out** | User (logged in) clicks "Log out". | Session cleared; user is redirected to login/landing. |
| **Invalid login** | User submits wrong email or password. | Error message shown (e.g. "Invalid email or password"); user can retry. |
| **Validation errors (sign up / login)** | User submits empty fields, invalid email, or weak password. | Inline or form-level messages; form not submitted until valid. |
| **Protected route (not logged in)** | User visits a page that requires auth (e.g. /expenses) without a token. | Redirect to login (and optionally back to intended page after login). |

---

### 2. Expense management

| Scenario | Steps | Outcome |
|----------|--------|---------|
| **Add expense** | User (logged in) goes to "Add expense" → fills amount, description, category, date → submits. | Expense saved; user sees success and list/dashboard updated. |
| **Edit expense** | User opens an expense (e.g. from list) → changes fields → saves. | Expense updated; list/dashboard reflects change. |
| **Delete expense** | User chooses "Delete" on an expense → confirms. | Expense removed; list/dashboard updated. |
| **List expenses** | User opens expenses list. | All their expenses shown (default order, e.g. newest first). |
| **Filter by date range** | User sets "From" and "To" dates (e.g. on list or report) → applies. | Only expenses in that range are shown or used in totals. |
| **Filter by category** | User selects one or more categories in a filter → applies. | Only expenses in those categories are shown. |
| **Empty state** | User has no expenses (or filter returns none). | Friendly empty state (e.g. "No expenses yet" / "Add your first expense"). |
| **Form validation (expense)** | User submits with missing amount, invalid number, or future date if not allowed. | Clear validation messages; form not submitted until valid. |

---

### 3. Category management

| Scenario | Steps | Outcome |
|----------|--------|---------|
| **View categories** | User opens "Categories" or category selector (e.g. in add expense). | Predefined categories + user's custom categories are listed. |
| **Create custom category** | User goes to "Categories" → "Add category" → enters name (and optional icon/color) → saves. | New category created; available in expense form and filters. |
| **Use category in expense** | User adds/edits expense and picks a category (predefined or custom). | Expense is stored with that category; appears in filters and reports. |
| **Edit custom category** | User edits name (and optional fields) of a custom category → saves. | Category updated; existing expenses keep the category id, display shows new name. |
| **Delete custom category** (if supported) | User deletes a custom category. | Category removed; existing expenses may keep a "deleted" or "Uncategorized" reference; or block delete if in use (product decision). *Not implemented in this app.* |

---

### 4. Reporting

| Scenario | Steps | Outcome |
|----------|--------|---------|
| **View monthly total** | User opens "Report" or "Dashboard" and selects a month (or "current month"). | Total spending for that month is shown. |
| **View breakdown by category** | User opens report/dashboard for a period. | Spending per category shown as list and/or chart (e.g. pie/bar). |
| **Change report period** | User selects different month or date range. | Totals and breakdown update for that period. |
| **Empty report** | User selects a period with no expenses. | "No data for this period" (or zero totals). |

---

### 5. AI assistant

| Scenario | Steps | Outcome |
|----------|--------|---------|
| **Open chat** | User (logged in) opens "AI Assistant" or "Ask about your spending". | Chat UI opens; optional short hint (e.g. "Ask things like: What were my top categories last month?"). |
| **Ask a question** | User types a natural-language question (e.g. "How much did I spend on food in January?") → sends. | Request sent to backend; loading state shown. |
| **Receive streaming answer** | Backend fetches user's data, calls LLM, streams response. | Answer appears incrementally in the chat; user sees it as it's generated. |
| **Ask follow-up** | User sends another message in the same conversation. | Context (e.g. previous messages + data) used; new answer streamed. |
| **AI unavailable / error** | LLM or network fails. | Clear message (e.g. "Assistant is temporarily unavailable"); user can retry. |
| **No data for question** | User asks about a period or category with no expenses. | Assistant responds based on context (e.g. "You have no expenses in that period."). |

---

### 6. Cross-cutting and edge cases

| Scenario | Steps | Outcome |
|----------|--------|---------|
| **Session expiry** | User's JWT expires while using the app. | Next API call returns 401; user is redirected to login with a short message. |
| **Network error** | Request fails (timeout, no connection). | Generic error message; retry or "Try again" where appropriate. |
| **Responsive use** | User opens app on phone or tablet. | Layout adapts; all main flows (auth, expenses, categories, report, chat) usable on mobile. |
| **First-time user** | New user after sign up lands in app. | Empty expense list and categories; clear CTAs (e.g. "Add your first expense", "Ask the assistant"). |

---

## High-level architecture

```
                    ┌─────────────────────────────────────────────────────────┐
                    │                      USER (browser)                      │
                    └───────────────────────────┬───────────────────────────────┘
                                                │
                    ┌───────────────────────────▼───────────────────────────────┐
                    │  FRONTEND (React 18 + TypeScript + Vite)                   │
                    │  · Auth (login/signup)  · Expense CRUD  · Reports/charts   │
                    │  · Category management  · AI chat UI (streaming)          │
                    │  Hosted: S3 + CloudFront (or Amplify)                     │
                    └───────────────────────────┬───────────────────────────────┘
                                                │ HTTPS
                    ┌───────────────────────────▼───────────────────────────────┐
                    │  API GATEWAY (REST)                                       │
                    │  /auth  /expenses  /categories  /report  /ai/chat         │
                    └─────┬─────────────────────────────────────┬──────────────┘
                          │                                     │
          ┌───────────────▼───────────────┐     ┌───────────────▼───────────────┐
          │  LAMBDA (API / business)     │     │  LAMBDA (AI assistant)        │
          │  · JWT validation             │     │  · Load user expenses/summary  │
          │  · Expenses CRUD              │     │  · Build context for LLM     │
          │  · Categories, reporting      │     │  · Call LLM API (streaming)   │
          └───────────────┬───────────────┘     └───────────────┬───────────────┘
                          │                                     │
                          │                     ┌───────────────▼───────────────┐
                          │                     │  EXTERNAL: LLM API            │
                          │                     │  (Claude / OpenAI / etc.)     │
                          │                     └───────────────────────────────┘
                          │
          ┌───────────────▼───────────────┐
          │  DATABASE (DynamoDB)              │
          │  users, expenses, categories      │
          └─────────────────────────────┘
```

| Layer | Responsibility |
|-------|----------------|
| **Frontend** | UI for auth, expense list/form, categories, reports/charts, and AI chat. Sends JWT on API calls. |
| **API Gateway** | Single REST entrypoint; routes to the right Lambda. |
| **API Lambda** | Auth, expenses, categories, and report endpoints; reads/writes DB; validates JWT. |
| **AI Lambda** | Receives chat message; fetches current user’s expense data; builds context; calls LLM; streams or returns response. |
| **Database** | DynamoDB tables: users, expenses, categories; all queryable by user id. |
| **LLM API** | External service; receives context + user question; returns (streamed) answer. |

---

**Commands (from repo root):** `pnpm run dev` (API + web), `pnpm run build` (build all), `pnpm run deploy` (API + web), `pnpm run lint`, `pnpm run test`. Type-check: see [Before you submit](#before-you-submit-required-checks) below.

---

## Before You Submit (Required Checks)

Run these and fix any failures before sharing:

| Check | Command | Where |
|-------|---------|--------|
| **Type checking** | `pnpm run typecheck` | Repo root (runs in both apps) or `pnpm run typecheck` in `apps/api` / `apps/web` |
| **Linting** | `pnpm run lint` | Repo root (both apps) |
| **Tests** | `pnpm test` | Repo root (api + web) |

- **API type-check** uses `tsconfig.build.json` (test files excluded); **web** same. Application code must have no type errors.
- **Style compliance:** Code follows the project principles — minimalistic, functional where it helps, immutability (const, no unnecessary mutation), single responsibility, DRY, clear layering.

---

*Extropy Home Challenge — Option 1 (Personal Expense Tracker) + AI Option A (Smart Assistant).*
