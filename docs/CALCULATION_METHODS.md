# Monetary calculation methods

## Precision and rounding

Monetary operations use Decimal.js, configured for 40 significant digits with `ROUND_HALF_UP`. User-entered amounts remain strings until validated and converted to Decimal. Provider rates are normalized as decimal strings. No JavaScript `Number` multiplication/division is used to calculate amounts. `Number` is used only to feed visual chart coordinates after financial values are calculated.

Calculations retain full configured precision until a display or explicitly defined currency-rounding boundary. Currency formatting uses ISO minor units: zero-decimal currencies (for example JPY, KRW, VND, CLP), three-decimal currencies (for example KWD, BHD, JOD, OMR), four-decimal CLF/UYW, and two digits for ordinary currencies such as USD, EUR and PKR. Half-up rounding is applied for the shown minor-unit amount. A display-rounded value does not overwrite the original input or saved provider rate.

## Conversion and cross rates

- Direct pair: `converted amount = source amount × (quote units per source unit)`.
- Reciprocal: `rate(quote → source) = 1 ÷ rate(source → quote)`.
- Cross rate with a shared pivot: `rate(source → quote) = rate(pivot → quote) ÷ rate(pivot → source)`.
- Same-currency conversion is an exact 1:1 identity and does not need an API request.

The provider API supplies the direct pair observation; ForexPulse does not blend alternate vendor data. Calculations and persisted conversions retain the rate string, source/type and provider observation date.

## Percentage change and normalized comparison

For positive start/end values, `change % = ((end - start) ÷ start) × 100`. A zero starting value has no percentage change and is shown as unavailable. Historical changes compare the first and last actual returned observations in the selected range. Missing dates remain missing.

For relative multi-currency charts, `normalized value = (observation ÷ first available observation) × 100`. Each currency series starts at 100 on its own first date; line gaps are not backfilled.

## Fees and remittance quotes

`percentage fee = transfer amount × fee percentage ÷ 100`; fixed fees are added separately.

- **Deducted from sent amount:** `transferable = sent amount - percentage fee - fixed fee`; `recipient = transferable × quoted rate - receiving-side fee`; sender-paid equals the entered send amount.
- **Added on top:** `transferable = sent amount`; `sender-paid = sent amount + percentage fee + fixed fee`; `recipient = sent amount × quoted rate - receiving-side fee`.
- Effective rate is `recipient net ÷ sender paid`. A fee larger than its applicable amount is rejected.

Remittance quotes are manual entries. The app does not fabricate brand/provider quotes or initiate transfers.

## Freelance income estimate

- Hourly: `hourly amount × hours per workday × workdays per month`.
- Daily: `daily amount × workdays per month`.
- Monthly salary: the entered monthly gross amount.
- Fixed project: one entered project per modeled month for monthly projection; this is explicitly a projection assumption.
- Platform and processing fees are each calculated from monthly gross, and the fixed transfer fee is deducted in the payment currency.
- Net foreign income is converted at the selected/manual reference rate. An optional user-entered tax percentage is applied to converted net as an estimate, not as a statutory calculation.
- Effective hourly equivalent divides net local income by modeled hours. Annual projection is monthly gross × 12 and is not guaranteed income.

## Invoice, landed cost, profit and margin

- Invoice subtotal is the sum of each positive quantity × non-negative unit price. Discount applies to subtotal; entered tax applies to discounted subtotal; processing percentage and fixed fee are itemized from the invoice total. Converted net proceeds are shown only when an available or manual rate exists.
- Landed cost customs base is purchase cost + international shipping + insurance. Entered duty is applied to that base; entered tax is applied to customs base + duty + handling. Local transport is added after converting foreign costs. Per-unit cost is landed total ÷ units.
- Pricing revenue uses list price × (1 - discount). Selling fee applies to discounted revenue. Net profit is revenue after selling fees - total cost and expenses. Markup is profit ÷ total cost; margin is profit ÷ net revenue. Break-even list price accounts for the entered discount and percentage selling fee.
- No statutory tax, customs tariff, product classification or legal duty is inferred.

## Travel budgets and holdings

Trip exchange rate is stored as destination units per one home-currency unit. A destination-currency expense is converted to home currency by dividing by this rate; a home-currency expense is unchanged. Actual spend and planned estimates remain separate. Actual transaction conversions are rounded to the home currency's minor digits. Average daily spending divides actual home-currency spend by trip calendar duration (minimum one day).

Holdings are user-recorded amounts. Acquisition cost is recorded amount × manually entered acquisition rate. Current value is amount × the latest retrieved reference rate; difference/percentage compare those two estimates. This is not a bank balance, trade execution, realized P&L or investment advice.
