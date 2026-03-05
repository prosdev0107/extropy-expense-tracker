# Expense Tracker API

Serverless API (API Gateway HTTP API + Lambda) for the expense tracker and AI assistant. For full setup, deploy, and architecture see the [root README](../../README.md).

## Stack

- **Serverless Framework** v3, **Runtime:** Node.js 20.x, **Build:** serverless-esbuild (TypeScript)
- **API:** AWS HTTP API (API Gateway v2)
- **Database:** DynamoDB (users, expenses, categories; PAY_PER_REQUEST)
- **Auth:** JWT (sign/verify in Lambda); passwords hashed with bcrypt

**Env (per stage):** `JWT_SECRET`, `OPENAI_API_KEY` (required for `/ai/chat`). [OpenAI API keys](https://platform.openai.com/api-keys). See [Environment files](#environment-files).

## API (OpenAPI 3.0 — `openapi.yaml`)

| Method | Path | Auth | Handler |
|--------|------|------|---------|
| POST | /auth/register | No | auth |
| POST | /auth/login | No | auth |
| GET | /expenses | JWT | expenses |
| POST | /expenses | JWT | expenses |
| GET | /expenses/{id} | JWT | expenses |
| PUT | /expenses/{id} | JWT | expenses |
| DELETE | /expenses/{id} | JWT | expenses |
| GET | /categories | JWT | categories |
| POST | /categories | JWT | categories |
| PUT | /categories/{id} | JWT | categories |
| GET | /report | JWT | report |
| POST | /ai/chat | JWT | aiChat |

- **Base URL (after deploy):** HTTP API URL (e.g. `https://xxxxxx.execute-api.us-east-1.amazonaws.com`).
- **Auth:** `Authorization: Bearer <token>` on all routes except register/login.
- **CORS:** All origins; headers `Content-Type`, `Authorization`.

## Environment files

| Stage | When used | File |
|-------|-----------|------|
| **dev** | `pnpm run dev` (local) | `.env.dev` |
| **prod** | `pnpm run deploy` | `.env.prod` |

- **Local:** Copy `env.dev.example` → `.env.dev`. Set AWS credentials; optional `OPENAI_API_KEY`. Deploy once so DynamoDB tables exist.
- **Production:** Copy `env.prod.example` → `.env.prod`. Set AWS credentials, `JWT_SECRET`, `OPENAI_API_KEY`.

Do not commit `.env.dev` or `.env.prod`. Optional overrides: `.env.dev.local` / `.env.prod.local` (add to `.gitignore`).

## Commands (from `apps/api`)

| Command | Description |
|---------|-------------|
| `pnpm run dev` | Run API locally (http://localhost:3000), uses `.env.dev` |
| `pnpm run deploy` | Deploy to production (stage `prod`); serverless-dotenv-plugin loads `.env.prod` |
| `pnpm run build` | Type-check + serverless package |
| `pnpm run test` | Unit tests (Vitest) |
| `pnpm run lint` | ESLint |
| `pnpm run invoke:local -- -f auth -p event.json` | Invoke a function locally |

From **repo root**: `pnpm run dev` starts API + web; `pnpm run deploy` deploys both (API uses `.env.prod`, web uses `apps/web/.env.production`).

**Web app:** Set `VITE_API_URL=http://localhost:3000` in `apps/web/.env.development` for local API. After deploy, use the printed API URL in `apps/web/.env.production`.
