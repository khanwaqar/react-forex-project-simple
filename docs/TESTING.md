# Testing

## Automated commands

```sh
npm ci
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

Vitest covers decimal conversion/rounding, currency minor units, reciprocal/cross rates, fee modes, remittance, freelance projections, invoice, landed cost, markup vs margin/break-even, travel budget conversions, watch thresholds, date ordering, CSV formula safety, Frankfurter provider parsing/errors, IndexedDB persistence and backup validation, searchable currency selection and cached/missing source labels.

Playwright uses deterministic Frankfurter responses (no API key/network dependency) for dashboard conversion and swapping, saved conversion history, rates table, historical and normalized charts, freelance, remittance, trip/expense creation, watches, business calculators, holdings, Pakistan-source labels, mobile navigation, theme and offline/error handling.

## Live provider checks

The public API was separately checked from a browser in the preview deployment. To repeat locally, open the app while online and inspect the dashboard and `/pakistan`; each observation must show its returned provider date. A direct provider-specific SBP observation can lag behind the blended series and must remain distinctly labelled.

## Manual visual/accessibility review

- Review 320, 375, 390, 768, 1024, 1440 and 1920px viewports.
- Test keyboard-only currency search and navigation, focus ring, theme switch and the mobile navigation drawer.
- Confirm provider errors show retry/unavailable states and never show made-up numerical values.
- Verify `navigator.onLine` messaging and original dates after the offline rate cache is used.
- Review actual desktop/mobile/light/dark screenshots from the preview deployment in `docs/screenshots/`.
- `npm run capture:screenshots` captures the actual production build with live provider requests. Set `FOREXPULSE_SCREENSHOT_URL` to a Ready deployment to capture remotely; otherwise the script starts the local production preview.
- Lighthouse should be run on the production preview URL; record actual category scores in `docs/FINAL_REPORT.md` rather than estimating them from local checks.
