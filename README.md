# KOX V2 — Finance Workspace

KOX is a personal and family finance workspace focused on accurate records, understandable budgets, and calm data presentation.

## V2 design direction

- Restrained Liquid Glass: controlled translucency and blur, quiet borders, no decorative glare or reflection overlays.
- Neutral mineral palette with semantic color reserved for financial states.
- Clear metric hierarchy, tabular financial numerals, consistent control geometry, and mobile safe-area spacing.
- Motion stays short and subordinate to the task.

## Current implementation status

### Working in this source tree
- Local-first workspace persistence using IndexedDB with a localStorage fallback.
- Income and expense records, multi-currency snapshots, budgets, savings goals, and analytics views.
- JSON/CSV portability.
- Basic PWA manifest and app-shell service worker. The worker caches the static shell only; it does not sync or cache financial API responses.
- GitHub Pages deployment workflow uses the checked-in `bun.lock` rather than calling `npm ci` without a package-lock.

### Not yet implemented — do not treat as live functionality
- Supabase authentication, cloud persistence, household invitations, and production RLS policies.
- Server-side currency-rate ingestion and verified rate provenance.
- AI assistant backed by authorized user data.
- Push notifications, recurring transaction scheduler, and conflict-safe offline write queue.
- File storage on R2, transactional email, billing, product analytics, and error monitoring.

## Architecture decision

The current codebase is a Vite + React SPA deployed as a static site. It is intentionally kept intact for this first V2 foundation pass so existing finance calculations and screens are not discarded.

The production target is a staged migration to **Next.js App Router + Supabase** on Vercel. This is a real hosting decision: Next.js server routes, secure session handling, and Supabase server-side authorization are not provided by GitHub Pages. Railway should only be introduced if a workload cannot be handled safely by Next.js route handlers or Supabase Edge Functions. R2 is for user-uploaded files/exports only; financial ledger records belong in PostgreSQL. Resend and Paddle are deferred until email workflows and paid plans are actually required.

## Target module boundaries

```text
src/
  app/                    # Next.js routes, layouts, loading and error boundaries
  components/             # Shared UI primitives and composed components
  features/
    auth/                 # Session and account lifecycle
    ledger/               # Transactions and immutable FX snapshots
    budgets/              # Budget rules and threshold evaluation
    household/            # Membership, invitations, roles
    goals/                # Savings goals and contributions
    analytics/            # Read models and reporting
    assistant/            # Permission-scoped AI tools
  domain/                 # Pure types, invariants and domain rules
  server/
    supabase/             # Server/client factories and authorization helpers
    services/             # Use cases and transactional workflows
    schemas/              # Zod validation schemas
  lib/                    # Formatting, dates and shared utilities
  styles/                 # Design tokens and global styles
supabase/
  migrations/             # Versioned SQL schema and RLS policies
  functions/              # Edge functions for scheduled/server workflows
```

## Data integrity rules for the production build

1. Store monetary values as integer minor units; never use floating-point values as the source of truth.
2. Preserve the original currency, FX source, FX timestamp, and immutable conversion snapshot on every cross-currency transaction.
3. Enforce household membership and role checks in PostgreSQL RLS, not only in the client UI.
4. Make retries idempotent for writes and webhook/event handlers.
5. Never expose Supabase service-role keys, AI provider keys, or billing secrets to browser code.
6. Label unavailable, stale, or manually configured rates honestly; never substitute invented live prices.
7. Provide loading, empty, error, and offline states for every data-dependent screen.

## Development

```bash
bun install --frozen-lockfile
bun run dev
bun run lint
bun run build
```

The repository has not been build-verified in this environment because package installation could not complete. Run the commands above in CI before treating this package as deployable.


## Studio UI integration (KOX V2)

The latest Google AI Studio snippets have been merged into the existing Vite/React codebase:

- Added persisted `language` and `glassIntensity` appearance preferences, with backward-compatible defaults when loading older local snapshots.
- Added Arabic/English selection and theme controls in Settings. Language selection updates the document language and direction; the current application copy is still predominantly English, so this is not yet a complete app-wide translation.
- Added a bounded glass-intensity control and CSS variables. The implementation deliberately caps blur and opacity to keep the glass restrained and avoid distracting reflections.
- Standardized chart frame sizing and left-to-right rendering for charts and financial amounts.
- Applied tabular numeric alignment to financial figures.

These changes are presentation and local-preference improvements only. They do not add cloud authentication, live exchange-rate fetching, family accounts, or AI-backed financial analysis.
