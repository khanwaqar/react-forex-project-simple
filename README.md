# ForexPulse

**Know your rates. Understand your money.**

ForexPulse is a responsive, installable currency-intelligence application for comparing dated reference rates and planning everyday international finances. It is an information and calculation tool: it does not provide trading quotes, investment/tax/legal advice or transaction execution.

## Product features

- Instant, bidirectional USD/PKR-first conversion with searchable verified currency metadata, exact decimal calculations, favorites, shareable pair URLs and manual-rate mode
- Multi-currency conversion from one source amount, plus a sortable/filterable 200+ currency-rate explorer and CSV export
- Historical rate charts, range statistics, missing-observation disclosure and normalized two-to-five-currency performance comparison
- Persistent rate watches checked on demand, saved pairs and recently used pairs
- Freelance net-earnings estimator, manually-entered remittance quote comparison, local travel budget, invoice/landed-cost/pricing calculators and a local holdings ledger
- Pakistan currency hub showing blended reference values separately from a dated State Bank of Pakistan provider series
- Local conversion/calculation history, IndexedDB financial records, validated JSON backup import/export, dark/light/system themes and browser-local preferences
- PWA application shell, last-rate cache, visible offline/stale state and install/update support where browsers allow

## Technology

React 19 · strict TypeScript · Vite 8 · Tailwind CSS 4 · React Router 7 · TanStack Query 5 · Zustand 5 · Decimal.js · Zod 4 · React Hook Form · Recharts · IndexedDB (`idb`) · Vitest 5 · React Testing Library · Playwright · ESLint 10 · Prettier · GitHub Actions · Vercel

## Run locally

Requirements: Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Vite prints the local development URL (normally `http://127.0.0.1:5173`). No API key or `.env` file is required. `VITE_RATE_API_BASE` in `.env.example` is an optional public endpoint override; never place secrets in `VITE_*` variables.

## Routes

| Route         | Purpose                                                            |
| ------------- | ------------------------------------------------------------------ |
| `/`           | Dashboard, converter and multi-currency conversion                 |
| `/rates`      | Supported currency rates, dated comparison and CSV export          |
| `/history`    | Historical observations, statistics and saved conversion history   |
| `/compare`    | Normalized multi-currency historical performance                   |
| `/pakistan`   | Pakistan-focused currency views and separately labelled SBP source |
| `/alerts`     | Local threshold watches checked on demand                          |
| `/freelance`  | Freelance earnings and fee estimator                               |
| `/remittance` | Manual quote comparison (not provider offers)                      |
| `/travel`     | Local travel budgets and editable expenses                         |
| `/business`   | Invoice, import landed-cost, profit/margin and saved scenarios     |
| `/holdings`   | Manually recorded local balances and indicative valuation          |
| `/settings`   | Preferences, browser notifications and local data backup/clear     |
| `/privacy`    | Privacy, provider methodology and financial disclaimer             |

## Quality checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npx playwright install chromium
npm run test:e2e
npm audit
```

The Playwright suite uses deterministic provider fixtures. It verifies the application UI and financial workflows repeatably; live provider checks are separate and do not inject fixture values into production. See [docs/TESTING.md](docs/TESTING.md).

## Provider and calculation overview

Frankfurter v2 is the single production rate dataset. It provides daily blended reference rates and actual returned historical observations without an API key. Each rate keeps its provider observation date, source, rate type and retrieval time. The application does not combine values from unrelated sources into an unlabelled series, fabricate a fallback, interpolate missing dates or call daily reference data “real-time”.

All monetary calculations use Decimal.js. Calculation precision (40 significant digits) remains separate from ISO currency display precision and half-up display rounding. Rate cross-conversion uses one common pivot: `quote per source = quote per pivot ÷ source per pivot`. Fee, tax and duty percentages are inputs; the platform does not infer legal tax/customs obligations.

More detail: [provider coverage](docs/API_PROVIDERS.md), [calculation methods](docs/CALCULATION_METHODS.md), and [architecture](docs/ARCHITECTURE.md).

## Privacy and data use

There is no account, backend database, analytics tracker, bank link, payment credential or API secret. Settings, favorites and rate watches use browser local storage. Trips, expenses, holdings and saved calculator/conversion records use local IndexedDB. The application does not upload these records or sync them across devices. Browser storage is not encrypted; export a backup before changing devices or clearing site data.

Public rate requests go directly to Frankfurter and expose standard network request metadata such as the user's IP address. Optional browser notification permission is requested only after a user action. Watches are checked while the app is being used/on manual request, not continuously in the background.

## Data interpretation and limitations

- Frankfurter rates are blended daily middle/reference rates, not executable bid/ask offers. Banks, cards and transfer providers apply their own spreads and fees.
- Historical observations can be absent, revised or published at differing dates. ForexPulse shows gaps rather than synthesizing market points.
- The SBP provider series is shown separately and may lag. It is not described as an open-market or bank customer buy/sell rate.
- Remittance entries are manual user-provided quotes; no provider quotations are fabricated or fetched.
- Local balances are personal records with indicative conversion, not connected account data or investment advice.
- The public provider has no SLA; stale cached rates remain stamped with their original observation date.

## Documentation and screenshots

- [Initial audit](docs/INITIAL_AUDIT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API providers](docs/API_PROVIDERS.md)
- [Calculation methods](docs/CALCULATION_METHODS.md)
- [Testing](docs/TESTING.md)
- [Security](docs/SECURITY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Portfolio summary](docs/PORTFOLIO_SUMMARY.md)
- [Final report](docs/FINAL_REPORT.md)
- [Changelog](docs/CHANGELOG.md)

### Actual application screenshots

These screens were captured from the production build in Chromium using live Frankfurter responses, not static mockups:

| View                  | Screenshot                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Desktop dashboard     | ![ForexPulse desktop dashboard](docs/screenshots/forexpulse-desktop-dashboard.png)         |
| Mobile dashboard      | ![ForexPulse mobile dashboard](docs/screenshots/forexpulse-mobile-dashboard.png)           |
| Light mode            | ![ForexPulse light mode](docs/screenshots/forexpulse-light-mode.png)                       |
| Dark mode             | ![ForexPulse dark mode](docs/screenshots/forexpulse-dark-mode.png)                         |
| Currency converter    | ![ForexPulse converter](docs/screenshots/forexpulse-currency-converter.png)                |
| Historical rates      | ![ForexPulse historical rates](docs/screenshots/forexpulse-historical-rates.png)           |
| Currency comparison   | ![ForexPulse comparison](docs/screenshots/forexpulse-currency-comparison.png)              |
| Freelance calculator  | ![ForexPulse freelance calculator](docs/screenshots/forexpulse-freelance-calculator.png)   |
| Remittance comparison | ![ForexPulse remittance comparison](docs/screenshots/forexpulse-remittance-comparison.png) |
| Travel budget         | ![ForexPulse travel budget](docs/screenshots/forexpulse-travel-budget.png)                 |
| Business calculators  | ![ForexPulse business calculators](docs/screenshots/forexpulse-business-calculators.png)   |
| Pakistan currency hub | ![ForexPulse Pakistan currency hub](docs/screenshots/forexpulse-pakistan-currency-hub.png) |

Holdings: `docs/screenshots/forexpulse-holdings.png`.
