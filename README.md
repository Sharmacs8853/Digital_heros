# Digital Heroes — Web-to-Print Platform

Configure, design, proof and order custom print across six divisions: labels & stickers, race & event numbers, MTB boards, stamps, trophies and laser-cut work.

- **Plan, architecture and decisions:** [docs/ENGINEERING_PLAN.md](docs/ENGINEERING_PLAN.md)
- **Live URL / test credentials:** _added at first deploy_

## Repository layout

```
apps/web          Next.js 16 app: storefront, customer area, admin console, /api/v1
packages/core     Pure domain logic shared by web, server and a future mobile app
supabase/         SQL migrations (schema source of truth) and seed data
docs/             Engineering plan, schema notes, ADRs
```

## Prerequisites

- Node.js 20 (`.nvmrc`), npm 10
- Docker Desktop (running) for the local Supabase stack

## Getting started

```bash
npm install
cp .env.example apps/web/.env.local    # fill in values printed by `npm run db:start`
npm run db:start                        # local Supabase: applies migrations + seed
npm run dev                             # http://localhost:3000
```

## Scripts

| Command                               | What it does                                  |
| ------------------------------------- | --------------------------------------------- |
| `npm run dev`                         | Start the web app                             |
| `npm run build`                       | Production build of every workspace           |
| `npm run lint` / `typecheck` / `test` | Quality gates (same as CI)                    |
| `npm run format`                      | Prettier write                                |
| `npm run db:reset`                    | Re-create the local DB from migrations + seed |
| `npm run db:types`                    | Regenerate TypeScript types from the local DB |

## Rules of the road

- Never commit `.env*` files; only `.env.example` is tracked.
- Schema changes go through a new file in `supabase/migrations/`.
- UI follows atomic design; import boundaries are enforced by ESLint (`apps/web/eslint.config.mjs`).
