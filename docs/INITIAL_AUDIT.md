# ForexPulse modernization — initial repository audit

**Audit date:** 2026-12-16
**Repository:** `khanwaqar/react-forex-project-simple`
**Production URL:** <https://react-forex-project-simple.vercel.app/>
**Starting branch/commit:** `main` / `cbda1ea` (`updated project`)
**Working tree:** clean before audit changes; the repository had only `main` and its remote tracking branch.
**Personal GitHub authentication:** `git@github-personal:` resolves to `khanwaqar`.

## Existing application

- A small Create React App 5 / React 18 application, with a class-based converter, two native currency dropdowns, amount field, swap/reset and a spinner.
- Initial pair is USD → PKR, but amount is `1` and the currency list contains only seven codes. It has no currency search, rate metadata, history, persistence, error state, accessibility treatment or calculator validation beyond a few amount checks.
- `src/config/api.js` provides an APILayer `exchangerates_data/convert` URL and embeds an API credential in client-side source. `src/Converter/CurrencyConverter.js` sends that credential in a browser header. The credential must be revoked/rotated at APILayer; its value is deliberately not reproduced here. Removing it from the new source will not erase it from Git history.
- The request handler does not check `response.ok`, assumes `info.rate` and `result` exist, logs provider data/errors to the console, and only turns off the spinner after transport/JSON success or catch. A provider 401/403/429 or changed response shape therefore leaves the user with no useful explanation. Exposure, plan/quota, CORS/network behavior and the provider's current account state are all plausible failure causes; the stored credential's validity cannot be inferred safely from source alone.
- Styling relies on Bootstrap, Font Awesome and Google Fonts loaded externally, has fixed-width controls, and is not a responsive financial dashboard. The HTML and PWA manifest still identify the page as “React App” / CRA sample.
- Only two commits exist in repository history: CRA initialization and the converter update. No Vercel config is tracked. GitHub reports the latest Vercel production deployment in February 2023; the requested production URL currently serves the CRA HTML shell.

## Baseline checks

- `npm ci`: installs, but reports **109 dependency vulnerabilities** (9 low, 61 moderate, 32 high, 7 critical) and multiple deprecated CRA toolchain packages.
- `npm run build`: passes with Create React App, but warns that `caniuse-lite` is stale and Node emits a deprecation warning.
- `CI=true npm test -- --watchAll=false`: fails. The sole CRA template test still expects “learn react”, which is not in the actual converter UI.
- No TypeScript or lint scripts/configuration exist.

## Provider research (official docs and live endpoint checks)

### Frankfurter v2 — selected primary source

- Current docs describe a keyless reference-rate API covering **219 currencies**, rates from **132 central banks/official sources**, and daily historical data back to 1948. The data is published once or a few times per day, not a real-time trading quote. There is no monthly quota, but traffic is rate-limited and there is no SLA. Cache responses and display the provider date/source. Attribution is appreciated; underlying source terms still apply.
- Live checks on 2026-12-16 returned USD→PKR `277.03` dated `2026-12-16`, plus working historical series and metadata for PKR. Use the API's own observation date; do not call this an executable or live-market quote.
- Frankfurter lists State Bank of Pakistan as a source and exposes a provider-specific SBP route. The tested SBP USD→PKR response was dated `2026-11-30`, whereas the blended rate was dated `2026-12-16`; SBP's batch can lag by weeks. Show that publication date and official-source label distinctly. Do not relabel the blended reference rate as an SBP official rate or Pakistani open-market buying/selling quote.
- Links: <https://frankfurter.dev/> · <https://frankfurter.dev/providers/> · <https://frankfurter.dev/methodology/> · <https://frankfurter.dev/license/>.

### ExchangeRate-API Open Access — evaluated, not blended with the primary source

- Its keyless Open Access endpoint returned USD→PKR and documents once-daily updates, rate limiting and required attribution. Its standard historical API is a separate product; the open endpoint is not a replacement for Frankfurter's long daily history.
- Its live USD→PKR observation on audit day differed slightly from Frankfurter. These distinct reference datasets must not be mixed in a single unexplained rate series.
- Link: <https://www.exchangerate-api.com/docs/free>.

### State Bank of Pakistan direct website

- The tested public archive URL returned HTTP 403 to the audit client. Frankfurter documents an SBP-sourced dataset, but its direct-provider observation can lag. No scraping or claim of direct live SBP connectivity is justified from these checks.

## Architectural direction

- Retire the client-side APILayer key entirely and use a typed Frankfurter provider adapter without credentials for reference-rate conversion and historical data; keep provider, rate date and retrieval/cache freshness with each response.
- Model rates as normalized observations with an explicit source/rate type. Treat manual rates and the dated SBP dataset separately. A provider outage must show cached/stale values with their original date or an honest unavailable state—never invented fallback values.
- Use decimal arithmetic for every money calculation, separating calculation precision from ISO currency display precision. Preserve raw user input as text until validated.
- Replace the stale CRA toolchain with strict TypeScript + Vite and feature-oriented React routes, React Query caching, local-only Zustand/IndexedDB state, explicit schema validation and automated testing.

## Release/security notes

- Revoke/rotate the discovered APILayer credential at the provider; do not commit a substitute secret. New primary data access requires no API secret, so no API proxy is initially needed.
- Keep production untouched. Configure and test a separate Vercel preview using the existing project after implementation, with Vite routing/output and a supported Node runtime.
- The audit checkpoint preserves the original app in Git history. Do not rewrite history or print credential values.
