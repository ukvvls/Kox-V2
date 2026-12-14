# KOX V2 — Implementation Plan

## Product workflow

The daily path is: open the workspace → understand current available balance and period cashflow → review transactions needing attention → add or correct a transaction → check budget pressure and household scope. The overview must answer these questions without making the user scan a wall of equal-weight cards.

## Layout hierarchy

1. **Global shell:** compact brand/header, clear primary action, scope/period/currency controls grouped together.
2. **Overview:** net balance is the focal value; period income/expense and budget capacity are supporting values; chart and recent ledger follow.
3. **Ledger:** searchable/filterable records with explicit date, amount, category, owner and currency snapshot.
4. **Budgets and goals:** progress and thresholds are semantic, not decorative.
5. **Settings:** rates show source and last-updated time; import/export and data controls are separated from account/security controls.

## Architecture choices and trade-offs

- Keep the current Vite implementation as the preservation baseline during the first visual/PWA pass. A simultaneous framework migration would make it harder to distinguish design regressions from application regressions.
- Move the production app to Next.js App Router + Vercel before enabling cloud auth and privileged server workflows. GitHub Pages cannot run Next.js server routes or protect server-only secrets.
- Use Supabase Postgres as the financial source of truth. Use RLS and server-side checks for every household-scoped operation.
- Keep money math in pure domain modules. UI components must not calculate financial totals independently.
- Use Supabase Edge Functions or Next.js route handlers for small server workflows. Add Railway only if measured workload or runtime constraints justify a separate service.
- Use R2 for documents/exports, not ledger rows. Defer Paddle and Resend until the product has real subscription or email lifecycle requirements.

## Migration sequence

### Stage A — visual and static foundation (this pass)
- Introduce a consistent mineral palette, controlled glass surfaces, responsive geometry and accessible focus states.
- Add PWA metadata, install icons and a static app-shell cache.
- Correct the GitHub Pages workflow to install from the committed Bun lockfile.
- Make storage fallback failures observable in the console.

### Stage B — framework and identity
- Create Next.js App Router application and port shared layout/features without changing domain rules.
- Configure Supabase SSR client, session refresh, login/logout, account deletion/export and protected routes.
- Add typed server actions/route handlers and schema validation.

### Stage C — financial persistence
- Design normalized tables for profiles, households, memberships, transactions, FX snapshots, budgets, goals and contributions.
- Add SQL constraints, indexes, audit timestamps, idempotency keys and restrictive RLS policies.
- Migrate local data through a validated import flow; never silently overwrite cloud records.

### Stage D — household and rates
- Add invitations, membership roles and server-enforced household boundaries.
- Ingest FX rates from a documented provider; retain source, timestamp, base/quote and rate per transaction snapshot.
- Distinguish live, delayed, stale and manually configured rates in the UI.

### Stage E — intelligence and operations
- Add permission-scoped AI tools that query authorized aggregates, not arbitrary client-supplied totals.
- Add recurring transactions, push notifications and a conflict-aware offline write queue with idempotent replay.
- Add Sentry and privacy-conscious Umami; add Resend/Paddle only when required.

## Release gates

- Unit tests for currency conversion, rounding, budget thresholds, period boundaries and household filtering.
- Integration tests for auth, RLS, invitation lifecycle and concurrent transaction writes.
- E2E tests for onboarding, adding/editing/deleting transactions, import/export, offline/reconnect and mobile layout.
- Production build and deployment preview must pass before release.
