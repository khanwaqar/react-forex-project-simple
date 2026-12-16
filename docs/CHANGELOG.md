# Changelog

## Unreleased — ForexPulse modernization

- Replaced the Create React App converter with React 19, strict TypeScript, Vite and a responsive fintech design system.
- Removed the APILayer credential-bearing client integration; added a validated, keyless Frankfurter v2 reference-rate adapter with dated per-currency observations and a distinct SBP source route.
- Added Decimal.js money operations, searchable fiat currency metadata, converter, multi-currency conversion, rate explorer, history, normalized comparisons, watchlist and manual threshold checks.
- Added local-first freelance, manual remittance, travel, invoice/landed-cost/pricing, holdings, data backup/restore, PWA shell and privacy/methodology routes.
- Added unit/component/E2E tests, formatting/lint/type/build/audit CI, Vercel SPA routing/security headers, docs and screenshot capture workflow.
- The original APILayer credential remains in historical commits and needs provider-side revocation/rotation. Git history was not rewritten.
