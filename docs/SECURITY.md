# Security and privacy

## Credentials and providers

- The original client-side APILayer credential was found in `src/config/api.js` at the starting revision. It is not copied into the ForexPulse source, `.env.example`, browser bundle or documentation. Revoke/rotate it at APILayer; deleting the file on this branch does not remove a credential from Git history. History rewriting is intentionally not part of this work.
- ForexPulse uses a public, keyless Frankfurter endpoint. No serverless proxy or API secret is needed. Do not add private values to a `VITE_*` variable; Vite embeds those variables in client bundles.
- Provider JSON is validated with Zod; network calls use HTTPS, timeouts, abort signals, status checks and rate-limit handling. Missing data is surfaced without synthetic fallback values.

## Browser storage

Preferences, favorites and watches are stored in localStorage under versioned keys. Query results are persisted for at most seven days with the original rate dates and retrieval times. Travel records, expenses, holdings and saved calculations are stored in a versioned IndexedDB database. This is browser-local storage, not encrypted, not synchronized and not backed up automatically. Users can export/import a validated, size-limited JSON backup and explicitly clear local records.

The app makes no analytics or advertising requests. Rate queries go to Frankfurter, which receives standard network metadata such as IP address. Browser notification permission is requested only on user action; no background polling is promised.

## Input/output handling

- Financial form values are validated with Zod and Decimal.js, including finite decimal amounts, positive rates, percentage ranges and fee limits.
- Imported backup JSON is size-limited and schema-validated before storage.
- CSV exports quote cells and prefix formula-leading spreadsheet cells to mitigate CSV formula injection.
- No untrusted HTML rendering or provider-supplied HTML is used.
- Remittance entries are manual estimates, not provider quotes or transactions.

## Deployed headers

`vercel.json` sets a content security policy allowing same-origin app resources and HTTPS Frankfurter API requests, plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and a restrictive `Permissions-Policy`. Service worker source is served with no-cache headers for reliable updates.

## Financial-data limits

Rates are indicative reference values and are not guaranteed executable. Values can be delayed, absent or revised. The application does not take bank credentials, payment details or account information and does not provide investment, tax or legal advice.
