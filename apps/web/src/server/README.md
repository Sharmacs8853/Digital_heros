# server/

Backend modules (ENGINEERING_PLAN §1.7). Every file here starts with `import "server-only";`.

```
server/
├── modules/<module>/   # *.service.ts · *.repository.ts · *.policy.ts · index.ts
├── adapters/           # Stripe, mailer, storage, Xero
├── shared/             # auth, db clients, errors, http wrapper, logger, events
└── jobs/               # background job handlers
```

Only `src/app/**` (route handlers, Server Components) may import from here.
