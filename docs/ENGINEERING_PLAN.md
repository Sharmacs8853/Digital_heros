# Digital Heroes Web-to-Print — Engineering Plan

> Status: Draft v0.1 · Owner: _you_ · Source of truth: `Digital_Heroes_PRD_level 2.pdf`
> This document covers how we will build the platform: architecture, patterns, folder layout, one fully designed feature (Pricing Engine), UI system rules, and the engineering practices expected at a large company.

---

## Table of contents

0. [Master checklist](#0-master-checklist)
1. [Backend architecture & design patterns](#1-backend-architecture--design-patterns)
2. [Frontend folder structure & design patterns](#2-frontend-folder-structure--design-patterns)
3. [Feature deep-dive: Pricing Engine + Configurator](#3-feature-deep-dive-pricing-engine--configurator)
4. [Atomic Design system for UI](#4-atomic-design-system-for-ui)
5. [Cross-cutting concerns (big-tech readiness)](#5-cross-cutting-concerns-big-tech-readiness)
6. [Ambiguities & decisions (ADR log)](#6-ambiguities--decisions-adr-log)
7. [Risks & mitigations](#7-risks--mitigations)
8. [Milestone plan](#8-milestone-plan)

---

## 0. Master checklist

Tick items as they ship. Every PRD testing-checklist item (§16) is marked **[T]**.

### Phase 0 — Setup & foundations

- [ ] New Vercel account + new Supabase project (PRD §15: must be new)
- [x] Monorepo scaffold (npm workspaces + Turborepo), TypeScript `strict`, ESLint, Prettier
- [x] `.env.example` committed, real `.env*` git-ignored, env validated with Zod (lazily, so CI builds need no secrets)
- [x] CI pipeline: format → lint → typecheck → unit tests → build; migrations + seed applied from scratch; gitleaks
- [ ] Playwright smoke test in CI (lands with the first real user journey in Phase 1)
- [ ] Preview deployments per PR (Vercel)
- [x] Design tokens + Tailwind theme + atomic component skeleton (+ import-boundary lint rules)
- [ ] Storybook
- [ ] Error tracking (Sentry) + structured logging with request IDs
- [ ] ADR folder (`docs/adr/`) + this plan reviewed

### Phase 1 — Identity & roles

- [ ] **[T]** Signup / login / logout / password reset (Supabase Auth) — signup, login, logout, email confirm done; **password reset pending**
- [x] `profiles` table with `role` (`customer` | `admin`), set by trigger on signup
- [x] Row Level Security (RLS) on every table; customer can only see own rows
- [x] Next.js `proxy.ts` (Next 16's renamed middleware) optimistic redirects: `/account/*` and `/admin/*` → signed in; the admin role is enforced by `requireAdmin()` (403) + RLS
- [ ] Seeded test credentials (customer + admin) documented in README

### Phase 2 — Catalogue & pricing

- [x] Divisions, parameter-driven products, option groups, option values (no SKU-per-size)
- [x] **[T]** Live configurator with instant price (`/products/[slug]`, same engine in browser + server)
- [x] **[T]** Volume-discount tiers applied automatically (+ "order N and save" nudge)
- [x] Tax (VAT/GST) inclusive totals, configurable rate (`tax_rates`)
- [x] Pricing API: `POST /api/v1/pricing/quote` (stateless), `POST /api/v1/quotes` (saved, signed-in)
- [ ] Product hub (equal-weight tiles) + gallery by product family — tiles done, **gallery pending**
- [ ] Admin: CRUD products, options, tiers

### Phase 3 — Designer & artwork

- [x] Design document schema (JSON scene graph) shared by client + server — `packages/core/src/design` (schema, safe-area geometry, text fitting, validation, CSV placeholders; 30 tests)
- [x] Canvas editor: text, fonts, sizes, colours, logo upload, move/resize/rotate — SVG editor at `/products/[slug]/design` (+ proof preview); logos PNG/JPG/WebP via `POST /api/v1/design-assets`
- [x] **[T]** Print-area constraints (elements cannot leave the safe zone) — enforced in `editorReducer` on rotated bounds, re-checked by `validateDesign`
- [x] Per-placeholder fitting: shrink-to-fit, tracking, min/max font size
- [x] Undo/redo, autosave, saved designs — undo/redo, on-device draft for new designs, `designs` table + `/api/v1/designs`, "My designs" on `/account`
- [x] Print areas per product / option (`print_spec`: safe margin, fixed areas, stamp sizes) — migration 0004
- [ ] Upload path: PDF / SVG / AI / PNG with server-side preflight (DPI, size, type) — raster preflight done (type by magic bytes, size, pixels, DPI); **finished-artwork upload (PDF/SVG/AI) pending** (ADR-015)

### Phase 4 — Cart, checkout, orders

- [x] Persisted quote → cart → Stripe Checkout (test mode) — `cart_items` (live pricing, ADR-018), `POST /api/v1/checkout`
- [x] Stripe webhook = source of truth for payment status (signature verified, idempotent) — `/api/v1/webhooks/stripe`, `stripe_events`, `mark_order_paid()` (ADR-019)
- [x] Order + order lines snapshot price & config (immutable after payment) — `orders`, `order_items` (+ design document), status history; `/orders/[id]`, "My orders"
- [ ] Invoice/receipt PDF download
- [ ] Xero-ready export (CSV/JSON in Xero invoice shape)

### Phase 5 — Proofs & print files

- [x] **[T]** Proof versions v1, v2… with approval log (who/when/which version) — `proofs` + `proof_events`, admin "Send proof", customer review on `/orders/[id]` (ADR-021)
- [x] Change requests with comments — `decide_proof()`; customer re-submits the edited design → next version
- [x] **[T]** Approval gate: print files unlock only after approval — `runPrintJob` refuses without an approved proof and renders FROM that proof (ADR-022)
- [x] **[T]** Server-side print-file generation (PDF + PNG, bleed + DPI per product type) — `server/modules/print` (ADR-020), chunked `print_jobs`, admin-only downloads
- [x] **[T]** CSV variable-data merge: one artwork per row, fitting rules applied — `variable_data_sets`, `parseCsv` + `checkVariableData`, per-row print files (ADR-023)
- [x] Output naming `OrderID_ProductType_Date_Output`, order-based folders in storage — `printFileName()`, bucket `print-files/<DH-number>/…`

### Phase 6 — Dashboards

- [ ] Customer dashboard: profile status, order history + status, saved designs, active proofs, invoices
- [ ] **[T]** One-click reorder
- [ ] **[T]** Admin pipeline: Quote → Order → Artwork → Proof → Production → Completed
- [ ] Searchable job DB (status, customer, date, product type) with server-side pagination
- [ ] Ready-for-production indicator
- [ ] **[T]** Admin file download (signed URLs)
- [ ] Reports: orders, revenue, product-family throughput
- [ ] Archive of completed jobs
- [ ] Admin user management

### Phase 7 — Quality & launch

- [ ] Email notifications: order placed, proof ready, proof approved, order completed
- [ ] **[T]** Responsive on mobile & desktop (test 360px, 768px, 1280px)
- [ ] **[T]** Error handling & edge cases (see §3.7 and §5.3)
- [ ] Accessibility audit (WCAG 2.2 AA, axe in CI)
- [ ] Lighthouse: Performance ≥ 90 mobile on marketing pages
- [ ] Security review (OWASP top 10 checklist, RLS tests)
- [ ] README: setup, architecture, schema docs, test credentials, decisions
- [ ] Production deploy + smoke test of the full journey

---

## 1. Backend architecture & design patterns

### 1.1 Architectural style: **Modular monolith with layered (clean) modules**

One deployable (Next.js on Vercel) + Supabase (Postgres, Auth, Storage) + a background job runner.
We do **not** start with microservices: one team, one product, and a hard deadline. Module boundaries are drawn so a module _could_ be extracted later (e.g. print-file engine → separate worker service).

```mermaid
flowchart LR
  subgraph Client
    W[Next.js web app]
    M[Future mobile app]
  end
  subgraph Server["Next.js server (Vercel)"]
    RH[Route Handlers /api/v1/*]
    SV[Services / use-cases]
    RP[Repositories]
    EV[Domain events → outbox]
  end
  subgraph Supabase
    PG[(Postgres + RLS)]
    ST[(Storage buckets)]
    AU[Auth]
  end
  JW[Job worker: print files, CSV merge, emails]
  EXT[Stripe · Email provider · Xero]

  W --> RH
  M --> RH
  RH --> SV --> RP --> PG
  SV --> EV --> PG
  PG -. jobs table / pgmq .-> JW
  JW --> ST
  JW --> EXT
  SV --> EXT
  W --> AU
```

### 1.2 Request layers (each module follows the same shape)

| Layer                          | File                                   | Responsibility                                                                 | Must NOT                                                         |
| ------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| **Route handler (controller)** | `app/api/v1/**/route.ts`               | Parse HTTP, auth guard, validate DTO with Zod, call service, map result → HTTP | Contain business rules or SQL                                    |
| **Service (use-case)**         | `server/modules/<m>/<m>.service.ts`    | Business rules, orchestration, transactions, emit domain events                | Know about `Request`/`Response`                                  |
| **Domain**                     | `packages/core/src/<m>/*`              | Pure functions & types (pricing math, state machines, design schema)           | Do I/O — pure and framework-free, so the mobile app can reuse it |
| **Repository**                 | `server/modules/<m>/<m>.repository.ts` | All DB access for the module, returns domain types                             | Leak Supabase types upward                                       |
| **Adapter**                    | `server/adapters/*`                    | Wrap 3rd parties (Stripe, email, Xero, storage) behind interfaces              | Be called directly from controllers                              |

**Why:** tests can target the domain and services without HTTP or a DB; swapping Stripe or the email provider touches one file.

### 1.3 Design patterns used and where

| Pattern                                  | Where                                                            | Why                                                                               |
| ---------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Repository**                           | Every module                                                     | Isolates Supabase; easy to mock in service tests                                  |
| **Strategy**                             | Pricing models (`area`, `fixed`, `per_character`, `per_item`)    | Six divisions price differently; new division = new strategy, no rework (PRD §14) |
| **Factory**                              | `PrintFileGeneratorFactory.for(productType)`                     | Bleed, DPI, output formats differ per product type                                |
| **State machine**                        | Order pipeline, Proof lifecycle                                  | Illegal transitions become impossible (e.g. Production before Proof approved)     |
| **Adapter / Port**                       | `PaymentGateway`, `Mailer`, `AccountingExporter`, `FileStorage`  | Stripe → other PCI provider; CSV export → live Xero API later                     |
| **Domain events + Transactional outbox** | `order.paid`, `proof.ready`, `proof.approved`, `order.completed` | Emails/jobs fire reliably even if the provider is down; no lost notifications     |
| **Command (job queue)**                  | Print-file generation, CSV merge                                 | Heavy work off the request path; retries; serverless time limits                  |
| **Specification / Policy**               | `canDownloadPrintFiles(order, user)`, `canApproveProof(...)`     | Authorization rules in one testable place (backed by RLS in DB)                   |
| **DTO + schema validation**              | Zod schemas in `packages/core`                                   | Same validation on client and server; typed API                                   |
| **Idempotency key**                      | Checkout, webhook handling, reorder                              | Double clicks and Stripe retries never create duplicate orders                    |

### 1.4 Order pipeline state machine

```mermaid
stateDiagram-v2
  [*] --> QUOTE: quote saved / cart
  QUOTE --> ORDER: payment succeeded (webhook)
  ORDER --> ARTWORK: artwork attached (designer or upload)
  ARTWORK --> PROOF: proof vN generated & sent
  PROOF --> ARTWORK: customer requests changes
  PROOF --> PRODUCTION: proof approved (gate unlocks files)
  PRODUCTION --> COMPLETED: admin marks done
  COMPLETED --> [*]
  QUOTE --> CANCELLED
  ORDER --> CANCELLED: refund (admin)
```

Every transition writes a row to `order_status_history (order_id, from, to, actor_id, reason, created_at)`.

Proof lifecycle: `draft → sent → (changes_requested | approved)`. Sending a new version marks the previous one `superseded`. Exactly one proof per order line can be `approved` (enforced by a partial unique index).

### 1.5 Heavy work: the print-file engine

- Designs are stored as a **JSON scene graph** (`DesignDocument`, schema in `packages/core`). Units are **millimetres**, never pixels.
- `packages/render` converts `DesignDocument → SVG`. The **same renderer** runs in the browser (live proof preview) and on the server (print file), so "what is approved matches what is printed" (PRD §6).
- Server pipeline: SVG → PDF (vector, with bleed box and trim box) and SVG → PNG (via resvg at the product's DPI).
- CSV merge: parse the CSV with a streaming parser, validate headers against the template placeholders, then process rows in **chunks of N** per job. That way 1 row or 5,000 rows both stay within serverless limits. Progress is stored on the job row.
- Job runner: Postgres-backed queue (`print_jobs` table or Supabase `pgmq`) drained by a worker endpoint (cron + on-enqueue trigger). Alternative: Inngest/Trigger.dev. Decision in ADR-004.
- Storage layout: `print-files/{orderId}/{OrderID}_{ProductType}_{YYYYMMDD}_{Output}.pdf`, private bucket, **signed URLs** (short expiry) for admins only.

### 1.6 API conventions

- REST, versioned: `/api/v1/...` (the future mobile app needs a stable contract, so we don't rely on Server Actions for the core API).
- JSON, `camelCase` fields; money as **integer minor units + currency** (`{ "amount": 551650, "currency": "INR" }`).
- Error envelope:
  ```json
  {
    "error": {
      "code": "INVALID_CONFIGURATION",
      "message": "Width must be between 20 and 500 mm",
      "details": [{ "field": "widthMm", "issue": "out_of_range" }],
      "requestId": "req_01H..."
    }
  }
  ```
- Status codes: 400 malformed, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict/illegal transition, 422 validation, 429 rate-limited, 500 unexpected.
- Pagination: cursor-based (`?cursor=…&limit=25`) for job lists.
- Every response has an `x-request-id` header; it is logged and shown in error UIs.

### 1.7 Backend module layout

```
apps/web/src/server/
├── modules/
│   ├── catalog/        # divisions, products, options (read-heavy, cached)
│   ├── pricing/        # quote calculation, persisted quotes
│   ├── designs/        # design documents, saved designs, uploads + preflight
│   ├── orders/         # cart, checkout, order state machine, reorder
│   ├── proofs/         # versions, approvals, change requests
│   ├── print-files/    # generator factory, CSV merge, job handlers
│   ├── payments/       # Stripe adapter, webhook handler
│   ├── notifications/  # email templates, outbox consumer
│   ├── accounting/     # Xero-shaped export, future Xero API adapter
│   ├── reports/        # aggregates for the admin dashboard
│   └── users/          # profiles, roles, admin user management
├── adapters/           # stripe.ts, mailer.ts, storage.ts, xero.ts
├── shared/
│   ├── auth.ts         # getSession(), requireRole()
│   ├── db.ts           # Supabase server client (user-scoped) + service client
│   ├── errors.ts       # AppError hierarchy → HTTP mapping
│   ├── http.ts         # withHandler(): validation, errors, request-id, logging
│   ├── events.ts       # outbox writer
│   └── logger.ts
└── jobs/               # job registry + worker entry
```

Each module contains: `*.service.ts`, `*.repository.ts`, `*.schemas.ts` (or re-exported from core), `*.policy.ts`, `*.test.ts`, `index.ts` (public API of the module; other modules import **only** from `index.ts`).

---

## 2. Frontend folder structure & design patterns

### 2.1 Repository layout (monorepo)

```
digital-heroes/
├── apps/
│   └── web/                      # Next.js (App Router) — storefront, customer, admin, API
├── packages/
│   ├── core/                     # pure TS: pricing engine, zod schemas, state machines, DesignDocument types
│   ├── render/                   # DesignDocument → SVG (shared by browser & server)
│   └── (config lives at the root for now: tsconfig.base.json, .prettierrc.json)
├── supabase/
│   ├── migrations/               # SQL migrations (source of truth for schema)
│   ├── seed.sql                  # divisions, products, test users
│   └── tests/                    # RLS tests (pgTAP)
├── docs/
│   ├── ENGINEERING_PLAN.md
│   ├── SCHEMA.md
│   └── adr/
└── .github/workflows/ci.yml
```

**Why a monorepo:** PRD §14 asks for a future mobile app. Putting pricing, validation and rendering in `packages/*` means a React Native app reuses the exact same rules.

### 2.2 `apps/web/src` structure

```
apps/web/src/
├── app/                                  # ROUTING ONLY — pages are thin
│   ├── (marketing)/
│   │   ├── page.tsx                      # home: product hub tiles
│   │   ├── gallery/[division]/page.tsx
│   │   └── products/[slug]/page.tsx      # configurator + live price
│   ├── (auth)/login/page.tsx, signup/, reset-password/
│   ├── (customer)/account/
│   │   ├── layout.tsx                    # guard: customer
│   │   ├── page.tsx                      # dashboard
│   │   ├── orders/[orderId]/page.tsx
│   │   ├── designs/page.tsx
│   │   └── proofs/[proofId]/page.tsx
│   ├── designer/[designId]/page.tsx      # full-screen editor
│   ├── cart/page.tsx, checkout/success/page.tsx
│   ├── (admin)/admin/
│   │   ├── layout.tsx                    # guard: admin
│   │   ├── jobs/page.tsx, jobs/[orderId]/page.tsx
│   │   ├── products/…, users/…, reports/page.tsx
│   └── api/v1/…                          # route handlers (see §1)
│
├── components/                           # ATOMIC, domain-agnostic UI (see §4)
│   ├── atoms/
│   ├── molecules/
│   ├── organisms/
│   └── templates/
│
├── features/                             # DOMAIN slices: compose atomic components + logic
│   ├── pricing/
│   │   ├── components/                   # domain organisms: ProductConfigurator, PriceSummary
│   │   ├── hooks/                        # useConfigurator, useLiveQuote
│   │   ├── api/                          # query/mutation hooks (TanStack Query)
│   │   └── index.ts                      # public surface of the feature
│   ├── designer/   (store/ with Zustand + command history)
│   ├── proofs/
│   ├── orders/
│   ├── account/
│   └── admin-jobs/
│
├── lib/
│   ├── api-client.ts                     # typed fetch wrapper, error envelope → ApiError
│   ├── supabase/{browser.ts,server.ts}
│   ├── format/{money.ts,date.ts,units.ts}
│   └── env.ts                            # zod-validated env
├── server/                               # backend (§1.7), marked `import 'server-only'`
├── styles/{globals.css,tokens.css}
└── proxy.ts                              # (Next 16 name for middleware) session refresh + optimistic role redirects
```

### 2.3 Frontend patterns

| Pattern                          | Rule                                                                                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Server Components first**      | Pages and data fetching are RSC by default; `"use client"` only for interactive leaves (configurator, designer, forms). This keeps JS bundles small (PRD: fast, mobile-first). |
| **Container / Presentational**   | `features/*` hooks own data and logic; `components/*` only render props. Atomic components never fetch.                                                                        |
| **Server state vs client state** | Server state → TanStack Query (cache, retries, `placeholderData`). Client UI state → `useState`/URL params. Complex editor state → Zustand store (designer only).              |
| **URL as state**                 | Configurator options and admin filters live in search params, so links are shareable and back/forward works.                                                                   |
| **Command pattern**              | Designer actions (`AddText`, `Move`, `Resize`) are commands with `do/undo`, which gives undo/redo and autosave diffs.                                                          |
| **Forms**                        | react-hook-form + the same Zod schema from `packages/core`.                                                                                                                    |
| **Feature public API**           | Import a feature only via `features/<x>/index.ts`; enforced by ESLint (`eslint-plugin-boundaries`).                                                                            |
| **Error boundaries**             | `error.tsx` per route segment; `not-found.tsx`; toasts for recoverable errors with the request ID.                                                                             |
| **Loading UX**                   | `loading.tsx` skeletons; stale-while-revalidate for prices (never flash ₹0).                                                                                                   |

---

## 3. Feature deep-dive: Pricing Engine + Configurator

**Why this feature:** it is the first thing every visitor touches. It is explicitly tested ("live pricing", "volume-discount calculation"), it is scored under _Data handling_ accuracy, and checkout, cart and reorder all depend on it.

### 3.1 Requirements (from PRD §2, §4, §5)

- Per-unit price by product, size, material, options, quantity; updates instantly.
- Parameter-driven: one product, many variants; no SKU per size.
- Volume discounts applied automatically from a quantity floor (e.g. 100+).
- Totals shown tax-inclusive; the checkout price equals the displayed price ("no surprises").
- Works for visitors (not logged in).

### 3.2 Pricing model

Prices are calculated with a **Strategy per product `pricing_model`**:

| Model      | Used by                                 | Unit net price                                                             |
| ---------- | --------------------------------------- | -------------------------------------------------------------------------- |
| `area`     | Labels, stickers, MTB boards, laser-cut | `max(minUnit, areaCm² × ratePerCm²) × materialMultiplier + Σ optionAdders` |
| `fixed`    | Trophies, stamps (by model)             | `basePrice × materialMultiplier + Σ optionAdders`                          |
| `per_item` | Race numbers                            | `basePrice + Σ optionAdders` (+ setup fee per order line)                  |

Line calculation (same for all models):

```
subtotalNet   = unitNet × quantity
tier          = highest volume tier where tier.minQty ≤ quantity
discount      = round(subtotalNet × tier.discountBps / 10_000)
lineNet       = subtotalNet − discount + setupFee
tax           = round(lineNet × taxRateBps / 10_000)
lineGross     = lineNet + tax          ← shown to the customer
```

Rules:

- Money = integer minor units (paise/pence). Rates stored as `numeric` in the DB and computed with a decimal library. Rounding is **half-up, only at the marked points**, so client and server always agree to the paisa.
- Discounts and tax in **basis points** (1000 bps = 10%) to avoid floats.
- **Price-cliff rule (edge case):** 99 units can cost more than 100 units after a tier discount. The API returns `nextTier` so the UI can nudge the customer: "Order 100 and pay less". (ADR-006)

**Worked example** (sticker, 50 × 50 mm, vinyl, gloss laminate, qty 250; rate ₹0.80/cm², gloss +₹2.00, tiers 100+ = 10%, 250+ = 15%, tax 18%):

| Step                  | Value                               |
| --------------------- | ----------------------------------- |
| Area                  | 25 cm²                              |
| Unit net              | 25 × 0.80 × 1.0 + 2.00 = **₹22.00** |
| Subtotal net          | 22.00 × 250 = ₹5,500.00             |
| Discount (15%)        | −₹825.00                            |
| Line net              | ₹4,675.00                           |
| Tax (18%)             | ₹841.50                             |
| **Total (incl. tax)** | **₹5,516.50** (₹22.07 per unit)     |

This example becomes a unit test.

### 3.3 Database design

```mermaid
erDiagram
  divisions ||--o{ products : has
  products ||--o{ option_groups : has
  option_groups ||--o{ option_values : has
  products ||--o{ volume_tiers : has
  tax_rates ||--o{ products : "applies to"
  products ||--o{ price_quotes : priced_as
  profiles ||--o{ price_quotes : owns
```

```sql
-- supabase/migrations/0002_catalog_pricing.sql

create type pricing_model as enum ('area', 'fixed', 'per_item');

create table divisions (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,              -- 'labels-stickers'
  name        text not null,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table tax_rates (
  id          uuid primary key default gen_random_uuid(),
  code        text unique not null,              -- 'STANDARD'
  rate_bps    int  not null check (rate_bps between 0 and 10000),
  valid_from  date not null,
  valid_to    date
);

create table products (
  id              uuid primary key default gen_random_uuid(),
  division_id     uuid not null references divisions(id),
  slug            text unique not null,
  name            text not null,
  pricing_model   pricing_model not null,
  base_rate       numeric(12,6) not null,        -- per cm² (area) or per unit (fixed/per_item), major units
  min_unit_minor  int  not null default 0,
  setup_fee_minor int  not null default 0,
  currency        char(3) not null default 'INR',
  size_rules      jsonb not null default '{}',   -- {minWidthMm,maxWidthMm,minHeightMm,maxHeightMm,stepMm}
  qty_rules       jsonb not null default '{"min":1,"max":100000,"step":1}',
  print_spec      jsonb not null default '{}',   -- {bleedMm, dpi, outputs:["pdf","png"]}
  tax_rate_id     uuid not null references tax_rates(id),
  pricing_version int  not null default 1,       -- bump on any price change
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on products (division_id) where is_active;

create table option_groups (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products(id) on delete cascade,
  code        text not null,                     -- 'material', 'finish', 'orientation'
  label       text not null,
  input_type  text not null check (input_type in ('select','radio','swatch','toggle')),
  is_required boolean not null default true,
  sort_order  int not null default 0,
  unique (product_id, code)
);

create table option_values (
  id               uuid primary key default gen_random_uuid(),
  group_id         uuid not null references option_groups(id) on delete cascade,
  code             text not null,                -- 'vinyl', 'gloss'
  label            text not null,
  price_adder      numeric(12,6) not null default 0,   -- per unit, major units
  price_multiplier numeric(6,4)  not null default 1.0,
  is_default       boolean not null default false,
  is_active        boolean not null default true,
  sort_order       int not null default 0,
  unique (group_id, code)
);

create table volume_tiers (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references products(id) on delete cascade,
  min_qty       int not null check (min_qty > 1),
  discount_bps  int not null check (discount_bps between 0 and 9000),
  unique (product_id, min_qty)
);

-- Persisted only when the user adds to cart / saves; live typing does NOT write here.
create table price_quotes (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references auth.users(id),      -- null for visitors (guest cart id below)
  guest_id         uuid,
  product_id       uuid not null references products(id),
  pricing_version  int  not null,
  config           jsonb not null,                       -- validated ProductConfig
  config_hash      text not null,                        -- sha256 of canonical config
  breakdown        jsonb not null,                       -- full PriceBreakdown snapshot
  total_gross_minor int not null,
  currency         char(3) not null,
  expires_at       timestamptz not null default now() + interval '7 days',
  created_at       timestamptz not null default now()
);
create index on price_quotes (user_id, created_at desc);

-- RLS
alter table divisions     enable row level security;
alter table products      enable row level security;
alter table option_groups enable row level security;
alter table option_values enable row level security;
alter table volume_tiers  enable row level security;
alter table price_quotes  enable row level security;

create policy "catalog public read" on products for select using (is_active);
-- (same public-read policy for divisions/options/tiers; writes only via is_admin())
create policy "admin write products" on products for all using (public.is_admin()) with check (public.is_admin());
create policy "own quotes" on price_quotes for select using (user_id = auth.uid());
-- inserts happen server-side through the service, never directly from the browser
```

Design notes:

- **No SKU table.** A variant is `product + config`; the config is validated against `option_groups` and `size_rules`.
- **`pricing_version`** — if an admin changes prices, older quotes are re-priced at checkout. If the total changes, the user sees a clear "price updated" notice. No silent surprises.
- **Order lines copy the `breakdown` snapshot**, so historic orders never change when the catalogue does (accounting integrity).

### 3.4 Shared domain code (`packages/core/src/pricing`)

```ts
// types.ts
export type ProductConfig = {
  productId: string;
  widthMm?: number;
  heightMm?: number;
  quantity: number;
  options: Record<string, string>; // { material: 'vinyl', finish: 'gloss' }
};

export type PriceBreakdown = {
  currency: string;
  unitNet: number;
  unitGross: number; // minor units
  subtotalNet: number;
  discount: { minQty: number; bps: number; amount: number } | null;
  setupFee: number;
  net: number;
  tax: { bps: number; amount: number };
  total: number;
  nextTier: { minQty: number; unitGross: number; savingsBps: number } | null;
  pricingVersion: number;
};

// engine.ts — pure, deterministic, no I/O
export interface PricingStrategy {
  unitNet(ctx: PricingContext): Decimal;
}
const strategies: Record<PricingModel, PricingStrategy> = { area, fixed, per_item };

export function calculatePrice(product: PricedProduct, config: ProductConfig): PriceBreakdown {
  assertValidConfig(product, config); // throws InvalidConfigurationError
  const unitNet = strategies[product.pricingModel].unitNet({ product, config });
  // …tier lookup, rounding, tax, nextTier
}
```

The browser uses this function for a **0 ms optimistic price**, and the server uses the **same function** to produce the authoritative price.

### 3.5 Backend API

#### `GET /api/v1/products/:slug`

Public, cached (`revalidateTag('catalog')` when an admin edits a product). Returns the product, option groups/values, size/qty rules, volume tiers, tax rate and `pricingVersion`. This is everything the client needs to compute prices locally.

#### `POST /api/v1/pricing/quote` — stateless calculation

Public, rate-limited (e.g. 60/min per IP), **no DB write**.

Request:

```json
{
  "productId": "7c1e…",
  "widthMm": 50,
  "heightMm": 50,
  "quantity": 250,
  "options": { "material": "vinyl", "finish": "gloss" }
}
```

Response `200`:

```json
{
  "currency": "INR",
  "unitNet": 2200,
  "unitGross": 2207,
  "subtotalNet": 550000,
  "discount": { "minQty": 250, "bps": 1500, "amount": 82500 },
  "setupFee": 0,
  "net": 467500,
  "tax": { "bps": 1800, "amount": 84150 },
  "total": 551650,
  "nextTier": { "minQty": 500, "unitGross": 2077, "savingsBps": 589 },
  "pricingVersion": 3
}
```

Errors: `404 PRODUCT_NOT_FOUND`, `422 INVALID_CONFIGURATION` (field-level `details`), `429 RATE_LIMITED`.

#### `POST /api/v1/quotes` — persist (add to cart / save)

Auth optional (guest ID cookie). The server **recalculates** the price and never trusts a price sent by the client. Returns `{ quoteId, breakdown, expiresAt }`. It accepts an `Idempotency-Key` header.

#### Checkout (consumes quotes)

`POST /api/v1/checkout` with `quoteIds[]` → the server re-validates each quote (expiry and `pricingVersion`), creates a Stripe Checkout Session with server-computed amounts, and returns the redirect URL.

#### Admin

`GET/POST/PATCH /api/v1/admin/products…`, `PUT /api/v1/admin/products/:id/tiers` — require `admin`; every write bumps `pricing_version` and revalidates the cache.

Sequence:

```mermaid
sequenceDiagram
  participant U as User
  participant C as Configurator (client)
  participant Core as @dh/core pricing
  participant API as POST /pricing/quote
  U->>C: change quantity to 250
  C->>Core: calculatePrice(product, config)
  Core-->>C: breakdown (instant, optimistic)
  C->>API: debounced 250 ms (AbortController cancels stale)
  API->>Core: same calculatePrice (authoritative data)
  API-->>C: breakdown
  C->>C: if mismatch → replace + log telemetry event
```

### 3.6 Frontend design

Component tree for `/products/[slug]` (atomic levels in brackets):

```
ProductDetailTemplate                         [template]
├── ProductGallery                            [organism]
├── ProductConfigurator  (features/pricing)   [domain organism]
│   ├── SizeInput (w × h, mm, with presets)   [molecule]  ← NumberField [atom] ×2, UnitBadge [atom]
│   ├── OptionGroupField × n                  [molecule]  ← RadioCard / Swatch / Select [atoms]
│   ├── QuantityStepper                       [molecule]  ← IconButton [atom], NumberField [atom]
│   └── VolumeTierTable (highlights active)   [organism]
└── PriceSummaryCard (sticky on desktop, bottom sheet on mobile)   [organism]
    ├── PriceText (unit, total; animates on change)     [atom]
    ├── DiscountBadge "15% volume discount applied"     [atom]
    ├── NextTierNudge "Order 500 → ₹20.77 each"         [molecule]
    └── Button "Design now" / "Upload artwork"          [atom]
```

State and data flow:

```ts
// features/pricing/hooks/useConfigurator.ts
const form = useForm<ProductConfig>({ resolver: zodResolver(productConfigSchema(product)) });
const config = useDebouncedValue(form.watch(), 250);
const optimistic = useMemo(() => safeCalculate(product, form.watch()), [product, form.watch()]);
const { data: confirmed, isFetching } = useLiveQuote(config); // TanStack Query, placeholderData: keepPrevious
const price = confirmed ?? optimistic;
// config is mirrored to URL search params → shareable link, survives refresh
```

UX details:

- Price never shows ₹0 or a blank. While fetching, the previous price stays with a subtle shimmer.
- Invalid input (e.g. width 5 mm) shows an inline error from the Zod message. The price card shows "Adjust size to see price" instead of a wrong number.
- Mobile: the summary is a sticky bottom bar with the total and CTA, and expands to the full breakdown.
- `aria-live="polite"` on the total so screen readers announce price changes.
- Tier table is tappable: tapping "250+" sets the quantity to 250.

### 3.7 Edge cases & tests

| Case                                          | Expected                                             |
| --------------------------------------------- | ---------------------------------------------------- |
| qty 99 vs 100 (tier boundary)                 | Tier applies at exactly 100; `nextTier` shown at 99  |
| Price cliff (99 costs more than 100)          | Nudge shown; documented in ADR-006                   |
| Size below min / above max / not on step      | 422 with field details; UI inline error              |
| Unknown option code / inactive option         | 422                                                  |
| Area below minimum → `min_unit_minor` applies | Unit price = min unit                                |
| Rounding (odd paise)                          | Client and server equal to the paisa (property test) |
| Admin changes price after the quote           | Checkout re-prices; user sees "Price updated"        |
| Quote expired                                 | Re-quote automatically; never charge a stale price   |
| Tampered client price                         | Ignored; server always recalculates                  |
| Huge quantity (1e9)                           | Rejected by `qty_rules.max`                          |

Tests:

- **Unit (Vitest):** table-driven tests for each strategy, tiers, rounding, and the worked example in §3.2.
- **Property-based (fast-check):** `total ≥ 0`; `unitGross` is non-increasing as tiers increase; client result = server result for random configs.
- **Integration:** route handler + test DB (Supabase local): 200/404/422/429.
- **E2E (Playwright):** change size, material and quantity → price updates → add to cart → cart total equals the displayed total.

---

## 4. Atomic Design system for UI

### 4.1 Levels and rules

| Level         | Examples                                                                                                                 | May import              | Rules                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------- | ---------------------------------------------------------------- |
| **Tokens**    | colours, spacing, radius, type scale, motion durations (`styles/tokens.css` → Tailwind theme)                            | —                       | No hard-coded hex/px in components, ever                         |
| **Atoms**     | `Button`, `IconButton`, `Input`, `NumberField`, `Label`, `Badge`, `PriceText`, `Spinner`, `Avatar`, `Swatch`, `Skeleton` | tokens                  | No state other than UI state; no data fetching; fully accessible |
| **Molecules** | `FormField` (Label+Input+Error), `QuantityStepper`, `SearchBar`, `StatusPill`, `FileDropzone`, `RadioCardGroup`          | atoms                   | Single purpose; still domain-agnostic                            |
| **Organisms** | `DataTable`, `Header`, `Sidebar`, `Modal`, `BottomSheet`, `Stepper`, `EmptyState`                                        | atoms, molecules        | Can hold internal UI state; receives data via props              |
| **Templates** | `DashboardTemplate`, `ProductDetailTemplate`, `AuthTemplate`, `EditorTemplate`                                           | anything above          | Layout only: slots/children, no data                             |
| **Pages**     | `app/**/page.tsx`                                                                                                        | templates, `features/*` | Fetch data (RSC), wire features into templates                   |

**Domain organisms** (e.g. `ProductConfigurator`, `ProofTimeline`, `JobPipelineBoard`) live in `features/*/components`. They compose atomic components and may use feature hooks. `components/*` must never import from `features/*`.

Enforce with `eslint-plugin-boundaries`:

```
atoms      → (tokens only)
molecules  → atoms
organisms  → atoms, molecules
templates  → atoms, molecules, organisms
features   → components/*, lib, packages/core
app        → everything
```

### 4.2 Component conventions

- Folder per component: `Button/{Button.tsx, Button.stories.tsx, Button.test.tsx, index.ts}`.
- Variants with `class-variance-authority` (`variant`, `size`, `tone`); merge classes with `tailwind-merge`.
- Accessible by default: built on Radix primitives where interactive (Dialog, Select, Tabs, Tooltip); visible focus ring; target size ≥ 44 px on mobile.
- Every atom and molecule has a Storybook story with all variants + a dark-on-light check. Visual regression (Chromatic or Playwright screenshots) on organisms.
- Motion: one shared set of durations/easings in tokens; respect `prefers-reduced-motion`.

### 4.3 Visual direction (PRD §12 "boutique industrial")

- Neutral warm base (paper/off-white + ink), **one** confident accent for every CTA, plus a secondary for status.
- Geometric display font for headings, a highly legible body font for dense specs at small sizes, and a mono font for specs and IDs (e.g. order numbers, dimensions).
- Product hub: equal-weight tiles (same size, same weight) as primary navigation.
- Micro-interactions: price tick animation, tile hover lift, proof version timeline. Subtle, never blocking.

---

## 5. Cross-cutting concerns (big-tech readiness)

### 5.1 Security

- Supabase Auth (JWT in httpOnly cookies via `@supabase/ssr`); HTTPS only; HSTS.
- **Defense in depth:** route guard (`proxy.ts`) → `requireRole()` in handler → policy check in service → **RLS in Postgres**. A bug in one layer is not a breach.
- Service-role key used only in server code and the worker; never shipped to the browser (ESLint rule + `server-only`).
- Stripe webhooks: verify signature, store `event.id` for idempotency.
- Uploads: allow-list MIME + magic-byte check, size limit, store in private bucket, sanitize SVG (strip scripts), rasterize/inspect PDFs server-side; signed URLs with short expiry.
- Rate limiting on auth, quote and upload endpoints.
- Security headers: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`.
- Audit log for admin actions (status changes, price edits, user role changes).
- Secrets only in Vercel/Supabase env; `.env.example` documents names; gitleaks in CI.

### 5.2 Data & schema governance

- Migrations are the only way to change the schema (`supabase/migrations`), reviewed in PR.
- `docs/SCHEMA.md` generated from the DB + hand-written notes (PRD deliverable: "documented schema").
- Generated TypeScript DB types (`supabase gen types`) committed and checked in CI.
- Timestamps in UTC (`timestamptz`); money in minor units; lengths in mm.
- Soft-delete (`archived_at`) for orders/designs; hard delete only for GDPR-style requests.
- Multi-account ready (PRD §14): `organizations` + `organization_members` tables planned; orders reference `account_id` which today = the user's personal account.
- Backups: Supabase daily backups; document restore steps.

### 5.3 Reliability & error handling

- Typed `AppError` hierarchy (`ValidationError`, `NotFoundError`, `ForbiddenError`, `ConflictError`) → one mapping to HTTP.
- Idempotency keys on checkout, reorder, proof approval.
- Jobs: retries with exponential backoff, dead-letter status, admin "retry job" button.
- Outbox pattern for emails/events, so nothing is lost on provider failure.
- Graceful degradation: if the quote API fails, the optimistic price still shows with "confirming price…", and checkout is blocked until confirmed.

### 5.4 Observability

- Sentry (frontend + backend) with release tags and source maps.
- Structured JSON logs (`requestId`, `userId`, `route`, `durationMs`); never log PII or card data.
- Product analytics events: `configurator_viewed`, `price_changed`, `add_to_cart`, `checkout_started`, `proof_approved`, `reorder_clicked` → funnel.
- Health endpoint `/api/health` (DB + storage reachability).

### 5.5 Performance

- Budgets: LCP < 2.5 s on 4G mid-range phone, JS < 170 KB gz on marketing routes, CLS < 0.1.
- RSC + streaming; dynamic import of the designer (heavy canvas lib) only on `/designer`.
- `next/image` with AVIF/WebP for gallery; fonts self-hosted with `next/font`, `display: swap`.
- Catalogue cached with tags; DB indexes on all filter columns of the job search.

### 5.6 Testing strategy (test pyramid)

| Layer         | Tool                        | Target                                                         |
| ------------- | --------------------------- | -------------------------------------------------------------- |
| Unit          | Vitest                      | `packages/core` ≥ 90% lines (pricing, state machines, fitting) |
| Component     | Testing Library + Storybook | atoms/molecules/organisms                                      |
| Integration   | Vitest + Supabase local     | services + repositories + RLS                                  |
| DB policies   | pgTAP                       | customer A can't read customer B's rows                        |
| E2E           | Playwright                  | the 10 PRD checklist journeys, mobile + desktop viewports      |
| Accessibility | axe-core in Playwright      | zero serious/critical violations                               |

### 5.7 Delivery workflow

- Trunk-based: short-lived branches, PR → review → squash merge; Conventional Commits.
- PR template: what/why, screenshots, test plan, migration notes, risk.
- CI gates: lint, typecheck, tests, build, bundle-size check, gitleaks.
- Preview deploy per PR; production deploys from `main`.
- Feature flags (simple `feature_flags` table or env) for risky features like CSV merge.
- Definition of Done: tests, docs updated, a11y checked, mobile checked, no new Sentry errors in preview.

### 5.8 Documentation deliverables

- `README.md`: overview, live URL, test credentials, local setup, scripts, env vars, architecture diagram.
- `docs/SCHEMA.md`: ERD + table descriptions.
- `docs/adr/NNN-title.md`: one file per decision (context → decision → consequences).
- `docs/API.md` (or OpenAPI generated from Zod via `zod-to-openapi`).

---

## 6. Ambiguities & decisions (ADR log)

The PRD explicitly scores how ambiguity is resolved. Each row below becomes a file in `docs/adr/`.

| #   | Ambiguity in PRD                                                                | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Reason                                                                                                                                       |
| --- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 001 | Currency & tax: PRD says "VAT" and "Xero", but the company is in India (.co.in) | Tax rate and currency are **configurable** (`tax_rates`, `products.currency`); seed with INR + 18% labelled "Tax (GST/VAT)"                                                                                                                                                                                                                                                                                                                                                                          | Works for any region without code changes                                                                                                    |
| 002 | "Quote" pipeline stage vs instant pricing (no quote forms)                      | `QUOTE` = a saved quote/cart line before payment; becomes `ORDER` on a successful payment webhook                                                                                                                                                                                                                                                                                                                                                                                                    | Keeps the PRD pipeline without adding manual quoting                                                                                         |
| 003 | "Score / configuration of saved designs" (§10)                                  | Treated as "**Store** / configuration of saved designs", likely a typo; show saved designs with their configuration                                                                                                                                                                                                                                                                                                                                                                                  | "Score" has no meaning in this domain; state this assumption openly                                                                          |
| 004 | Where server-side heavy jobs run on serverless                                  | Postgres-backed job queue + chunked worker endpoint; Inngest as the fallback                                                                                                                                                                                                                                                                                                                                                                                                                         | No extra infra; chunks fit serverless time limits                                                                                            |
| 005 | `.AI` upload (no browser renderer)                                              | Accept AI files saved with PDF compatibility; preflight server-side; reject others with a clear message                                                                                                                                                                                                                                                                                                                                                                                              | Most modern AI files are PDF-compatible                                                                                                      |
| 006 | Volume-discount price cliff                                                     | Allow it, show a `nextTier` nudge                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Industry norm; transparent to the customer                                                                                                   |
| 007 | Can a guest check out?                                                          | Guests can configure and price; **login is required to design, save and order** (PRD: "initiate signup / first order")                                                                                                                                                                                                                                                                                                                                                                               | Proofs and reorder need an account                                                                                                           |
| 008 | Server Actions vs REST                                                          | Versioned REST route handlers for the domain API                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A future mobile app needs a stable HTTP contract                                                                                             |
| 009 | Admin roles granularity                                                         | Single `admin` role now; `role` column + policy layer ready for `production_staff` later                                                                                                                                                                                                                                                                                                                                                                                                             | Simplest thing that meets the PRD                                                                                                            |
| 010 | Email provider                                                                  | Resend (or any SMTP) behind the `Mailer` adapter                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Swappable, free tier                                                                                                                         |
| 011 | Monorepo vs single app                                                          | npm workspaces + Turborepo: `apps/web` + framework-free `packages/core`                                                                                                                                                                                                                                                                                                                                                                                                                              | PRD §14 future mobile app reuses pricing, design rules and schemas                                                                           |
| 012 | Designer rendering technology (canvas library vs SVG)                           | Design = JSON scene graph in **mm** (`@dh/core/design`); editor renders it as **SVG**; server renders the same SVG to PDF/PNG                                                                                                                                                                                                                                                                                                                                                                        | "What is approved matches what is printed" (PRD §6): one renderer model, no canvas-to-print translation                                      |
| 013 | Text fitting order (PRD names shrink-to-fit, tracking, min/max size)            | Keep chosen size → tighten tracking to `minTracking` → shrink in 0.1 pt steps to `minFontSizePt` → else `TEXT_OVERFLOW` error                                                                                                                                                                                                                                                                                                                                                                        | Tracking first keeps text larger; deterministic, so proof = print file                                                                       |
| 014 | Safe area vs bleed                                                              | Background fills the bleed; every element must stay inside trim − `safeMarginMm` (checked on rotated bounds)                                                                                                                                                                                                                                                                                                                                                                                         | Nothing important can be trimmed off; editor clamps on every move                                                                            |
| 015 | Accepted logo formats (PRD lists PDF, SVG, AI, PNG)                             | Designer logos: PNG / JPG / WebP now. SVG needs sanitising (it can carry scripts); PDF/AI belong to the "upload finished artwork" path                                                                                                                                                                                                                                                                                                                                                               | Security first; raster logos cover most customers                                                                                            |
| 016 | Who writes uploads to storage                                                   | Browser → `POST /api/v1/design-assets` → server checks real type (magic bytes), size (≤ 4 MB, Vercel body limit), pixels → writes with service role. No user INSERT policy on the bucket                                                                                                                                                                                                                                                                                                             | Users can't bypass the checks by uploading straight to storage                                                                               |
| 017 | Saving a design with preflight errors                                           | Allowed (it's a draft); errors block proofing/ordering. Never saved: canvas ≠ product, or images outside the user's own folder                                                                                                                                                                                                                                                                                                                                                                       | Don't lose work, but never print bad artwork                                                                                                 |
| 018 | Where the cart price lives (refines ADR-002)                                    | `cart_items` = design + quantity only; every line is priced **live** on each view; the price is snapshotted onto the order at checkout. `price_quotes` stay for saved quotes                                                                                                                                                                                                                                                                                                                         | The cart can never show a stale price after an admin edit                                                                                    |
| 019 | How a payment is confirmed                                                      | Checkout creates the order (status `quote`) with server-computed snapshot totals; each Stripe line = the line total incl. tax (quantity 1, no re-rounding). Only `mark_order_paid()` (service role, one transaction) moves `quote → order`, and only if Stripe's `amount_total` and currency equal the order's. Called by the signed webhook (source of truth) and by the success page via `sessions.retrieve` (fast UX; works locally without a tunnel)                                             | Server-authoritative amounts, idempotent, no fake "paid"                                                                                     |
| 020 | Print-file engine stack                                                         | Design JSON → SVG (`renderDesignSvg` in `@dh/core`, same `layoutText` as the editor) → PNG with **resvg** (bundled OFL fonts only, no system fonts) → PDF with **pdf-lib** wrapping the PNG at exact physical size with TrimBox/BleedBox. Text measured with **fontkit** (full OpenType shaping). Raster capped at 50 MP (DPI lowered only for very large items). opentype.js 2.0 was rejected: it crashed on Inter's GSUB tables                                                                    | Proof and print file come from the same render, so "what is approved is what is printed"; pure-JS + one prebuilt native binary run on Vercel |
| 021 | Proof workflow and who may change artwork after payment                         | Admin sends proof vN (rendered from the order line's snapshot, stored with the exact document). Customer approves or requests changes via `decide_proof()` (DB checks owner + pending). To revise, the customer edits their saved design and submits it: server requires the SAME print size as paid for and a clean preflight with real fonts, replaces the snapshot and creates vN+1. One pending and one approved proof per line (unique indexes)                                                 | Price stays valid (size can't change); every version and decision is logged; print files come from the approved proof only                   |
| 022 | Running long renders on serverless (refines ADR-004)                            | `print_jobs` row per order line; each API call takes a 60 s lease via `claim_print_job()`, renders rows for ~20 s, saves progress and releases the lease; the admin's browser calls again until `done`. Files go to the private `print-files` bucket under `<DH-number>/`, named by `printFileName()`; RLS lets only admins see them                                                                                                                                                                 | No extra infrastructure, survives timeouts and double clicks, resumable after a crash (lease expires)                                        |
| 023 | CSV variable data                                                               | `{{field}}` placeholders in text; the customer uploads a CSV per order line (≤ 1000 rows, ≤ 512 KB). The server parses it (RFC 4180, own parser), requires every field as a column, rejects empty values and any row that doesn't fit its box with the real fonts, and stores only the used columns. The proof shows row 1; the print job renders one PDF + PNG per row (`…_L1-R0001`). No combined multi-page PDF (memory/time on serverless; PRD asks for one file per row). Locked after approval | Problems are found before anything prints, with row numbers; no stray personal data kept                                                     |

---

## 7. Risks & mitigations

| Risk                                    | Impact                       | Mitigation                                                                          |
| --------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| Print file ≠ on-screen proof            | Wrong prints, customer trust | One shared renderer (`packages/render`); golden-file snapshot tests of SVG output   |
| Fonts differ between browser and server | Text reflow in print         | Self-hosted font files embedded in PDF; same font files used by the server renderer |
| Serverless timeout on large CSV merges  | Failed jobs                  | Chunked jobs + progress + retry; row limit per order documented                     |
| Float rounding mismatch                 | Wrong totals                 | Integer minor units + decimal lib + property tests                                  |
| RLS misconfiguration                    | Data leak between customers  | pgTAP policy tests in CI; deny-by-default                                           |
| Scope too large for the deadline        | Incomplete submission        | Milestones below; vertical slices that are demoable end-to-end early                |

---

## 8. Milestone plan

| Milestone                 | Outcome (demoable)                                                                |
| ------------------------- | --------------------------------------------------------------------------------- |
| M1 — Foundations          | Repo, CI, deploy, auth, roles, tokens, atomic skeleton                            |
| M2 — Catalogue & pricing  | Product hub, configurator with live price + tiers, admin product editor           |
| M3 — Designer             | Template editor with print-area constraints, fitting, saved designs, upload path  |
| M4 — Checkout & orders    | Cart, Stripe test checkout, webhook, order records, invoices                      |
| M5 — Proofs & print files | Versioned proofs, approval gate, PDF/PNG generation, CSV merge                    |
| M6 — Dashboards           | Customer dashboard + reorder; admin pipeline, search, downloads, reports, archive |
| M7 — Hardening            | E2E suite green, a11y, performance, security review, docs, final deploy           |

> Build in **vertical slices**: each milestone ends with something working on the live URL, not a pile of half-finished layers.
