# ForexPulse final delivery report

Update this report only with measured verification results.

## Status

| Area                              | Result                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Original repository               | Audited on `main` / `cbda1ea`; CRA build passed, its template test failed; 109 baseline dependency audit findings                                                   |
| Provider                          | Frankfurter v2 selected; live endpoint records verified for currencies, latest rates, PKR history and SBP provider route                                            |
| Unit/component tests              | 38 passed across 7 files; 74.31% line coverage                                                                                                                      |
| Playwright                        | 12 E2E tests passed with deterministic provider fixtures                                                                                                            |
| Typecheck/lint/format/build/audit | All passed; `npm audit` reports 0 vulnerabilities                                                                                                                   |
| Live provider/screenshot check    | Live provider values verified; 12 actual-page screenshots recaptured from the Ready Vercel preview                                                                  |
| Lighthouse (desktop, v12.8.2)     | Performance 95, accessibility 96, best practices 93; SEO 63 due to Vercel preview `X-Robots-Tag: noindex`                                                           |
| Git branch/commits                | `feature/forexpulse-modernization`; audit `31c75a5`, implementation `62b03f0`, documentation follow-ups pushed after PR merge                                       |
| GitHub Actions                    | Full CI passed at `2a85c52`; `92921a1` verify job passed, E2E job failed; local rerun passed 12/12. https://github.com/khanwaqar/react-forex-project-simple/actions |
| Vercel preview                    | Ready: https://react-forex-project-simple-oae4ga39c-khanwaqars-projects.vercel.app/ (`dpl_CMrfv9rG8Yb8wrpstaKunTRREPq4`)                                            |
| Production                        | PR #1 merged to `main` as `80a5f24`; Vercel `dpl_95egjRY5uZQuDTypQZqk4sLJTfTn` Ready at https://react-forex-project-simple.vercel.app/                              |

## Security and remaining release tasks

The original application embedded an APILayer API credential in client source/history. The new app does not include it and uses a keyless provider, but provider-side revocation/rotation remains required. Do not rewrite history without separate authorization. PR #1 was merged by the repository owner while this work was in progress; Vercel automatically deployed that `main` merge to production. No direct production deployment or promotion command was issued in this session. Historical credential rotation remains outstanding.

The first manual Vercel deployment request was blocked by team-author permissions. A subsequent Git-triggered preview deployment completed Ready. Lighthouse used desktop settings; SEO is reduced by Vercel's preview `X-Robots-Tag: noindex`, so that score is not representative of a production deployment. Raw Lighthouse output is at `/tmp/forexpulse-lighthouse.json`.

## Known limitations

- Frankfurter is a public daily reference-rate service with no SLA; its values are not real-time trading or bank transaction quotes.
- SBP provider data may be delayed/batched. The direct SBP archive URL returned 403 during audit; the UI links to SBP and separately labels the provider series surfaced by Frankfurter.
- Remittance comparisons are manually entered, not integrated vendor quotes.
- Browser local storage and IndexedDB are not encrypted or synchronized.
- Browser watches are checked on open/manual request only; no background scheduler/push service is provided.
