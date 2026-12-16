# Portfolio summary

## ForexPulse — Currency intelligence and financial utilities

Rebuilt a legacy credential-dependent currency converter as a responsive React/TypeScript fintech PWA. ForexPulse pairs Decimal-based calculations with dated public reference data and local-first financial planning tools.

### Product and engineering highlights

- Daily reference rates and actual historical observations from 219-currency Frankfurter v2 coverage; PKR and a separately dated State Bank provider series.
- Exact Decimal.js conversion, reciprocal/cross rates, ISO-aware display rounding, and tested fee, freelance, remittance, travel, invoice, landed-cost, pricing and holdings calculations.
- Multi-currency conversion, favorites/watchlists, rates explorer, historical analytics, normalized comparisons and manually entered remittance quote comparisons.
- Responsive accessible currency search, charts, dark/light themes, local IndexedDB records, validated backup import/export, cached offline shell and explicit stale-rate labels.
- Strict TypeScript, Zod validation, React Hook Form, Vitest, React Testing Library, Playwright, GitHub Actions, ESLint/Prettier and Vercel preview configuration.

### Stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · React Router 7 · TanStack Query · Zustand · Decimal.js · Zod · React Hook Form · Recharts · IndexedDB · Vitest · Playwright · Vercel

### Demo

- Production remains the existing app at <https://react-forex-project-simple.vercel.app/> until review/approval.
- Preview URL: add the Ready feature-branch deployment after preview verification.
- Screenshots: `docs/screenshots/`.

### Portfolio paragraph

“ForexPulse is a privacy-first currency intelligence PWA that converts using Decimal.js, displays source-dated central-bank reference rates, and includes local-first tools for freelance income, remittance quote comparison, travel budgets and international business cost planning. I replaced exposed client-side API credentials and a failing legacy test setup with a typed provider adapter, validated data flows, extensive numerical tests, responsive accessibility-focused UI and automated preview CI.”
