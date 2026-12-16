# Architecture

## Data flow

```mermaid
flowchart LR
  Routes[React Router routes] --> Features[Feature screens]
  Features --> Hooks[Validated query and local-data hooks]
  Hooks --> Query[TanStack Query server state]
  Query --> Provider[Frankfurter v2 provider adapter]
  Provider --> API[Public keyless HTTPS API]
  Features --> Money[Decimal.js calculation utilities]
  Features --> Local[Zustand local preferences and watchlists]
  Features --> Forms[React Hook Form + Zod]
  Forms --> IDB[(IndexedDB local finance records)]
  Query --> Cache[Persisted 7-day query cache]
```

## Feature-oriented layout

- `src/app` owns providers and the route composition.
- `src/features` holds dashboard/converter, rate explorer, historical data, comparison, Pakistan hub, alerts, freelance, remittance, travel, business, holdings and settings screens.
- `src/components` contains shared layout, accessible currency selection, source labels, charts and common UI states.
- `src/services/providers/frankfurter.ts` is the sole rate-provider adapter. Zod validates response shapes before domain normalization.
- `src/utils/money` contains Decimal.js operations, currency precision and formatting, and fee/income/invoice/landed-cost/pricing/travel/watch calculations.
- `src/stores` persists compact preferences, favorites/recent pairs and watch definitions. `src/services/storage/localDb.ts` provides versioned IndexedDB stores for budgets, expenses, holdings and saved records.

## Rate model

`RateObservation` carries base, quote, decimal-string rate, provider observation date, source/rate type, retrieval time and optional stale state. `RateMap` retains an observation date per quote because provider rows may have different dates. The UI uses that per-quote date in rate rows. SBP-specific rates use a distinct `provider-reference` type and cannot silently replace blended rates.

Queries use 60-minute freshness for current reference data, 24-hour freshness for currency metadata and historical observations, one retry, and a seven-day persisted cache. The provider's own date is the rate date; local retrieval timestamps are not substituted for market observation timestamps. Cached data remains visible offline but is labelled cached and dated.

## Monetary conventions

- Decimal.js uses 40 significant digits and half-up rounding at explicitly requested boundaries.
- Amount and rate strings are retained as decimals through formulas. Currency-specific display precision is resolved from ISO minor-unit exceptions with a two-decimal default for ordinary currencies.
- Currency conversion is `amount × rate`; reciprocal and pivot-cross rates are calculated using Decimal values.
- Fees and entered tax/duty estimates are separate line items. Fee charge mode (deducted or added) is explicit for remittance estimates.
- History uses only returned observations. Normalized comparison values use `observation / first observation × 100`; dates with no value remain null/gaps.

## Offline/PWA behavior

The service worker caches the application shell and successful same-origin assets; navigation falls back to the cached shell/offline page. Rate data is persisted by TanStack Query in browser storage rather than silently rewritten as current. Calculators with manual rates remain usable offline. New service-worker versions wait for a user-triggered update action.

## Deliberate boundaries

- No serverless proxy is used: Frankfurter requires no key and was verified to support browser CORS. No private API secret is present in the new source or bundle.
- No rate polling runs in the background. Watches are checked when users explicitly open/check them.
- Bank/remittance rates, taxes and duties are not guessed. Manually supplied assumptions are labelled.
- Local financial records are not encrypted or synchronized and must not be represented as a bank balance or hosted account.
