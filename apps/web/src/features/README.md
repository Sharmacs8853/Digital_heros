# features/

One folder per domain slice (`pricing`, `designer`, `proofs`, `orders`, `account`, `admin-jobs`).

```
features/<name>/
├── components/   # domain organisms built from src/components/*
├── hooks/        # state + logic (useConfigurator, useLiveQuote …)
├── api/          # TanStack Query hooks calling /api/v1
└── index.ts      # the ONLY entry other code may import
```

Rules (enforced in `eslint.config.mjs`):

- `src/components/*` must never import from `features/*`.
- Features must not import `src/server/*`. They talk to the backend over HTTP (`/api/v1`).
