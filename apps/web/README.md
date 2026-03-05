# Expense Tracker – Web

React 18 + TypeScript + Vite frontend for the expense tracker and AI assistant. Full setup and deploy: [root README](../../README.md).

## Stack

- **Vite** 6, **React** 18, **TypeScript**, **React Router** 7
- **Env:** `VITE_API_URL` (and `DEPLOY_BUCKET` for deploy). See [Environment](#environment).

## Routes

| Path | Page |
|------|------|
| `/login` | Login |
| `/signup` | Sign up |
| `/expenses` | Expenses list & add/edit |
| `/categories` | Categories |
| `/report` | Report (totals, by category) |
| `/assistant` | AI chat |

Layout (header + nav) wraps all routes except login/signup.

## Environment

| File | When used | Variables |
|------|-----------|-----------|
| `.env.development` | `pnpm run dev` | `VITE_API_URL` (default `http://localhost:3000`) |
| `.env.production` | `pnpm run build` / `pnpm run deploy` | `VITE_API_URL`, `DEPLOY_BUCKET` (S3 bucket for deploy) |

Copy from `env.development.example` and `env.production.example`. Do not commit env files with secrets or project-specific URLs.

## Commands (from `apps/web`)

| Command | Description |
|---------|-------------|
| `pnpm run dev` | Vite dev server (http://localhost:5173) |
| `pnpm run build` | Production build → `dist/` |
| `pnpm run deploy` | Build + sync `dist/` to S3 (requires `DEPLOY_BUCKET` in `.env.production`) |
| `pnpm run preview` | Serve `dist/` locally |
| `pnpm run test` | Unit tests (Vitest) |
| `pnpm run lint` | ESLint |

From **repo root**: `pnpm run dev` starts API + web; `pnpm run deploy` deploys both.

## Deploy (S3)

1. One-time: create S3 bucket, enable static website (index + error = `index.html`), add bucket policy for public read.
2. In `.env.production`: set `VITE_API_URL` and `DEPLOY_BUCKET`.
3. From root: `pnpm run deploy` or `pnpm --filter web run deploy`; or from here: `pnpm run deploy`.

See [root README – Frontend deploy](../../README.md#frontend-s3--fast-and-simple) for full steps.

## Unit tests

Tests are **standalone**: no running API or external services; API and auth are mocked. After `pnpm install`, run `pnpm run test`. Lib tests (`src/lib/*.test.ts`) run in Node; component tests use jsdom. Fast subset: `pnpm exec vitest run src/lib/`.

## API URL in code

Use `getApiUrl()` from `@/lib/env` (or `src/lib/env.ts`) for the base URL.
