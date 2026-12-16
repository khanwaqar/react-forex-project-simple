# ForexPulse final delivery report

Update this report only with measured verification results.

## Status

| Area                              | Result                                                                                                                                  |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Original repository               | Audited on `main` / `cbda1ea`; CRA build passed, its template test failed; 109 baseline dependency audit findings                       |
| Provider                          | Frankfurter v2 selected; live endpoint records verified for currencies, latest rates, PKR history and SBP provider route                |
| Unit/component tests              | 38 passed across 7 files; 74.31% line coverage                                                                                          |
| Playwright                        | 12 E2E tests passed with deterministic provider fixtures                                                                                |
| Typecheck/lint/format/build/audit | All passed; `npm audit` reports 0 vulnerabilities                                                                                       |
| Live provider/screenshot check    | Production build displayed live provider values in Chromium; 12 actual-page screenshots captured                                        |
| Lighthouse                        | Pending; preview is not available for measurement                                                                                       |
| Git branch/commits                | `feature/forexpulse-modernization`; `31c75a5` audit, `62b03f0` implementation; branch pushed                                            |
| GitHub Actions                    | CI run `49815963512` was in progress at report update: https://github.com/khanwaqar/react-forex-project-simple/actions/runs/49815963512 |
| Vercel preview                    | Deployment `dpl_88GKS7EbV4BMgsW8fNoT7wgHS5z2` blocked: commit author lacks project-team access; no Ready preview URL                    |
| Production                        | Existing production URL unchanged; no promotion performed                                                                               |

## Security and remaining release tasks

The original application embedded an APILayer API credential in client source/history. The new app does not include it and uses a keyless provider, but provider-side revocation/rotation remains required. Do not rewrite history without separate authorization. Do not claim production-ready promotion until historical credential rotation, preview review, CI, Lighthouse measurements and production-branch approval are complete.

Vercel blocker: a team member must grant the commit author access to the Vercel project/team (or an authorized team member must create the deployment). Once authorized, retry the preview deployment and update this report with its Ready URL and measured Lighthouse results.

## Known limitations

- Frankfurter is a public daily reference-rate service with no SLA; its values are not real-time trading or bank transaction quotes.
- SBP provider data may be delayed/batched. The direct SBP archive URL returned 403 during audit; the UI links to SBP and separately labels the provider series surfaced by Frankfurter.
- Remittance comparisons are manually entered, not integrated vendor quotes.
- Browser local storage and IndexedDB are not encrypted or synchronized.
- Browser watches are checked on open/manual request only; no background scheduler/push service is provided.
