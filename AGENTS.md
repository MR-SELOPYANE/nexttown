# NEXT TOWN — Agent Instructions

## Project Overview

NEXT TOWN is a multi-modal mobility and cargo marketplace built with:

- **Frontend**: React 19, TanStack Router, React Query, Vite
- **Backend**: Supabase (planned), Netlify deployment
- **Styling**: Tailwind CSS v4
- **Maps**: Google Maps JS API
- **Testing**: Vitest
- **Language**: TypeScript

## Architecture (Post Phase 0)

```
src/
├── components/site/    # UI components
├── routes/            # TanStack file-based routes
├── lib/
│   ├── data/          # Storage seam and repository interfaces
│   ├── domain/        # Business types, roles, validation, seed
│   │   ├── types.ts   # Canonical domain types
│   │   ├── roles.ts   # Role definitions and labels
│   │   ├── nav.ts     # Navigation configuration
│   │   └── validation.ts  # Zod schemas
│   ├── services/      # Domain services (auth, booking, wallet, etc.)
│   ├── pricing/       # Pricing engine and server functions
│   ├── matching/      # Matching/scoring engine
│   ├── dispatch/      # Dispatch server functions
│   ├── realtime/      # Realtime channel infrastructure
│   ├── map/           # Map components and layers
│   ├── safety/        # Safety service and types
│   ├── ride/          # Ride tracker and types
│   ├── destinations/  # Destination recommendations
│   ├── pickup/        # Pickup zone system
│   ├── api/           # API client
│   ├── hooks/         # React hooks and queries
│   └── demo-store.tsx # World B demo state (dev-only)
└── server.ts          # Netlify/server entry
```

## Three Worlds

- **World A** (localStorage): Existing prototype data layer, will be migrated
- **World B** (demo): `DemoProvider` — dev-only, must be feature-flagged
- **World C** (Supabase): Server functions, partially wired

## Key Rules

1. **Never modify `supabase/schema_scaffold.sql`** without migration plan approval
2. **Never modify `routeTree.gen.ts`** except via route changes
3. **Never modify `package.json`/`.env`** without explicit instruction
4. **Production build must exclude demo code**
5. **All pricing must use `PricingRuleStore`** — no hardcoded fees
6. **All references use `NT-` prefix** — never `HS-`
7. **Terminology**: Transporter (not Operator), Lift Club (not Commute)
8. **Server functions** use `createServerFn` from `@tanstack/react-start`
9. **No direct localStorage imports** in domain services — use `src/lib/data/`

## Build Commands

```bash
npm run dev          # Vite dev server
npm run build        # Production build
npm run test         # Vitest
npm run lint         # ESLint
npm run format       # Prettier
```

## Known Issues

- `tsc --noEmit` fails on `src/lib/destinations/__tests__/recommend.test.ts:435` (corrupted test)
- `eslint .` times out due to `.netlify/functions-internal` in git
- Matching engine has zero UI consumers
- Dispatch server functions are unwired
- Console routes previously unguarded (fixed in Phase 0)

## Important Files

- `NEXT_TOWN_MIGRATION_MASTER_PLAN.md` — Migration roadmap
- `src/lib/store/HITCH HIKING SA.md` — BRS specification
- `PROJECT_ASSESSMENT.md` — Full forensic audit
- `src/lib/data/adapter.ts` — Storage seam
- `src/lib/data/repositories.ts` — Repository interfaces
