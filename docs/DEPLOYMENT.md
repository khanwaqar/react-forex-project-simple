# Deployment

## Existing Vercel project

The existing Vercel project `react-forex-project-simple` is connected to `khanwaqar/react-forex-project-simple` with `main` as its production branch. The repository is a static Vite SPA with no serverless functions, API secrets or backend service. Project configuration is set to Vite, Node 22.x, `npm ci`, `npm run build` and `dist` for preview builds.

1. Push `feature/forexpulse-modernization` through the `github-personal` SSH alias. GitHub Actions checks typecheck, formatting, lint, unit tests, build, audit and Chromium E2E.
2. Verify Vercel creates a **preview** deployment for the feature branch; inspect build logs and response headers.
3. Test the preview in desktop/mobile Chromium, including direct route navigation, currency API requests, cached values, PWA icons/manifest and service-worker updates.
4. Keep production branch `main` unchanged until the preview has been independently reviewed and explicitly approved. Do not deploy with `--prod` or promote this preview.

The checked-in `vercel.json` sets the install/build/output commands, catch-all SPA rewrite, security headers and service-worker revalidation headers. `package.json` and `.nvmrc` require Node 22.12+; Vercel project runtime should remain Node 22.x.

## Local production preview

```sh
npm ci
npm run build
npm run preview
```

Vite serves the production build at `http://127.0.0.1:4173`. The app calls the keyless Frankfurter API directly over HTTPS.

## Release gate

- [ ] `npm ci`, format, lint, typecheck, unit/component tests, production build, audit and Playwright pass.
- [ ] GitHub Actions succeeds for the exact feature commit.
- [ ] Vercel preview is Ready, with direct routes and CSP/API connectivity verified.
- [ ] Actual screenshots and Lighthouse scores are recorded in the final report.
- [ ] Revoke/rotate the legacy APILayer credential found in the original source/history.
- [ ] Confirm the production branch remains `main` and no preview was promoted.
- [ ] Review provider/data terms and confirm source labels/rate dates are accurate.
