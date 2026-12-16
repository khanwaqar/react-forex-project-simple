# API providers and rate data

## Selected primary provider: Frankfurter v2

Documentation reviewed on 2026-12-16:

- API: <https://frankfurter.dev/>
- Coverage/providers: <https://frankfurter.dev/providers/>
- Blend methodology: <https://frankfurter.dev/methodology/>
- Data/source terms: <https://frankfurter.dev/license/>

The public API needs no key and documents 219 currencies, 132 central-bank/official sources, daily reference rates, and daily history back to 1948 where supported. There is no monthly quota, but the public service rate-limits abusive request patterns and does not offer an SLA. Query caching is encouraged. Rates may be delayed, revised or missing; they are middle/reference rates, not executable trading quotes. The default blend is Frankfurter's calculation; underlying institution-specific data terms still apply.

### Used endpoints

| Path                                            | Use                                                                    | Data interpretation                                                                                        |
| ----------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /v2/currencies`                            | Provider-supported currency metadata, type and available history range | Currency choices are filtered to provider-listed `currency` types; crypto/metals are not presented as fiat |
| `GET /v2/rates?base=USD`                        | Current dated rates for a base                                         | Rows keep the date returned per quote; the response may contain differing observation dates                |
| `GET /v2/rate/{base}/{quote}`                   | Specific pair lookup                                                   | The returned object is retained as one dated observation                                                   |
| `GET /v2/rates?base=USD&quotes=PKR&from=…&to=…` | Historical time series                                                 | Only returned provider observations are plotted/exported; gaps are not filled                              |
| `GET /v2/providers/sbp/rate/usd/pkr`            | Separate State Bank source series for the Pakistan hub                 | Provider-specific official reference data; own publication date and source label, not an open-market quote |

Historical availability differs per currency; the currency list includes each provider's observed start/end range. The application lets provider errors and missing pairs remain unavailable. It does not invent a price or mix another vendor into the series.

## Pakistan / State Bank source

Frankfurter's provider list identifies the State Bank of Pakistan (`SBP`) as a source and its v2 API exposes provider-specific routes. During the initial live check, Frankfurter returned the SBP USD/PKR source value dated 2026-11-30 while the blended USD/PKR series was dated 2026-12-16. SBP may publish its datasets in monthly batches. ForexPulse therefore keeps it separate, displays its exact date and flags older observations. It does not label the blended feed as an official SBP fixing, bank customer buying/selling rate or Pakistani open-market rate.

The direct SBP archive URL tested during the audit returned HTTP 403 to this client. ForexPulse links to the official SBP public data page, does not scrape around access restrictions, and does not claim a direct live SBP API integration.

## Other provider evaluated

ExchangeRate-API Open Access was reviewed at <https://www.exchangerate-api.com/docs/free>. Its no-key endpoint returned PKR and states it updates once daily, is rate-limited and requires attribution. Its historical endpoint is a separate product. The value differed from Frankfurter on audit day, so it is not blended into latest or historical Frankfurter results. No failover is enabled; switching providers must remain explicit and source-labelled.

## Error and cache behavior

The adapter uses HTTPS, `Accept: application/json`, a 15-second abort timeout, HTTP status handling (including 429), response validation, query cancellation and typed errors. Queries retry once. Current rates are considered fresh for one hour, currency metadata for one day and historical series for one day. A seven-day local query cache supports offline return visits. Cache retrieval time and original observation date remain separate.

The browser calls Frankfurter directly; no serverless endpoint or secret is needed. Users' rate requests expose standard network metadata to the public API. No user calculation or local financial record is sent to the provider.
