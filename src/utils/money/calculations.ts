import Decimal from 'decimal.js'
import { decimal, minorUnitDigits, nonNegative, percentage, positive } from './decimal'

export interface FeeInput {
  amount: Decimal.Value
  percentageFee?: Decimal.Value
  fixedFee?: Decimal.Value
}

export interface FeeResult {
  gross: Decimal
  percentageFee: Decimal
  fixedFee: Decimal
  totalFee: Decimal
  net: Decimal
}

export interface RemittanceInput {
  amount: Decimal.Value
  rate: Decimal.Value
  percentageFee?: Decimal.Value
  fixedFee?: Decimal.Value
  feeMode: 'deduct' | 'add'
  recipientFee?: Decimal.Value
}

export interface RemittanceResult extends FeeResult {
  senderPaid: Decimal
  recipientGross: Decimal
  recipientNet: Decimal
  effectiveRate: Decimal | null
}

export function convertAmount(amount: Decimal.Value, rate: Decimal.Value): Decimal {
  return nonNegative(amount, 'Amount').mul(positive(rate, 'Exchange rate'))
}

export function reciprocalRate(rate: Decimal.Value): Decimal {
  return new Decimal(1).div(positive(rate, 'Exchange rate'))
}

/** Calculate source → quote using source and quote units per the same pivot. */
export function crossRate(sourcePerPivot: Decimal.Value, quotePerPivot: Decimal.Value): Decimal {
  return positive(quotePerPivot, 'Quote pivot rate').div(positive(sourcePerPivot, 'Source pivot rate'))
}

export function percentageChange(start: Decimal.Value, end: Decimal.Value): Decimal | null {
  const initial = decimal(start, 'Starting value')
  if (initial.isZero()) return null
  return decimal(end, 'Ending value').minus(initial).div(initial).mul(100)
}

export function calculateFees({ amount, percentageFee = 0, fixedFee = 0 }: FeeInput): FeeResult {
  const gross = nonNegative(amount, 'Gross amount')
  const percent = percentage(percentageFee, 'Fee percentage')
  const fixed = nonNegative(fixedFee, 'Fixed fee')
  const percentAmount = gross.mul(percent).div(100)
  const totalFee = percentAmount.plus(fixed)
  return { gross, percentageFee: percentAmount, fixedFee: fixed, totalFee, net: gross.minus(totalFee) }
}

export function calculateRemittance(input: RemittanceInput): RemittanceResult {
  const amount = nonNegative(input.amount, 'Sending amount')
  const rate = positive(input.rate, 'Quoted exchange rate')
  const fees = calculateFees({ amount, percentageFee: input.percentageFee, fixedFee: input.fixedFee })
  if (fees.totalFee.greaterThan(amount) && input.feeMode === 'deduct') {
    throw new RangeError('Sending fees cannot exceed the transfer amount when deducted.')
  }
  const senderPaid = input.feeMode === 'add' ? amount.plus(fees.totalFee) : amount
  const transferable = input.feeMode === 'deduct' ? fees.net : amount
  const recipientGross = transferable.mul(rate)
  const recipientFee = nonNegative(input.recipientFee ?? 0, 'Receiving fee')
  if (recipientFee.greaterThan(recipientGross))
    throw new RangeError('Receiving fee cannot exceed the converted amount.')
  const recipientNet = recipientGross.minus(recipientFee)
  const amountSentForConversion = input.feeMode === 'deduct' ? fees.net : amount
  return {
    ...fees,
    net: amountSentForConversion,
    senderPaid,
    recipientGross,
    recipientNet,
    effectiveRate: senderPaid.isZero() ? null : recipientNet.div(senderPaid),
  }
}

export interface FreelanceInput {
  mode: 'hourly' | 'daily' | 'monthly' | 'project'
  amount: Decimal.Value
  hoursPerDay?: Decimal.Value
  daysPerMonth?: Decimal.Value
  hoursWorked?: Decimal.Value
  workDaysPerMonth?: Decimal.Value
  platformFeePercent?: Decimal.Value
  processingFeePercent?: Decimal.Value
  fixedTransferFee?: Decimal.Value
  exchangeRate: Decimal.Value
  taxPercent?: Decimal.Value
}

export interface FreelanceResult {
  grossForeign: Decimal
  platformFee: Decimal
  processingFee: Decimal
  transferFee: Decimal
  netForeign: Decimal
  grossLocal: Decimal
  netLocal: Decimal
  estimatedAfterTax: Decimal
  monthlyProjectionForeign: Decimal
  annualProjectionForeign: Decimal
  effectiveHourlyLocal: Decimal | null
  totalMonthlyHours: Decimal
}

export function calculateFreelance(input: FreelanceInput): FreelanceResult {
  const amount = nonNegative(input.amount, 'Income amount')
  const hoursPerDay = nonNegative(input.hoursPerDay ?? 8, 'Hours per day')
  const workDays = nonNegative(input.workDaysPerMonth ?? 20, 'Working days per month')
  const totalMonthlyHours = hoursPerDay.mul(workDays)
  const grossForeign =
    input.mode === 'hourly'
      ? amount.mul(hoursPerDay).mul(workDays)
      : input.mode === 'daily'
        ? amount.mul(workDays)
        : input.mode === 'monthly'
          ? amount
          : amount
  const platformFee = grossForeign.mul(percentage(input.platformFeePercent ?? 0, 'Platform fee')).div(100)
  const processingFee = grossForeign
    .mul(percentage(input.processingFeePercent ?? 0, 'Processing fee'))
    .div(100)
  const transferFee = nonNegative(input.fixedTransferFee ?? 0, 'Fixed transfer fee')
  const netForeign = grossForeign.minus(platformFee).minus(processingFee).minus(transferFee)
  if (netForeign.isNegative()) throw new RangeError('Fees cannot exceed projected gross income.')
  const exchangeRate = positive(input.exchangeRate)
  const grossLocal = grossForeign.mul(exchangeRate)
  const netLocal = netForeign.mul(exchangeRate)
  const tax = netLocal.mul(percentage(input.taxPercent ?? 0, 'Estimated tax rate')).div(100)
  const monthlyProjectionForeign =
    input.mode === 'hourly' || input.mode === 'daily' ? grossForeign : grossForeign
  const annualProjectionForeign = input.mode === 'monthly' ? grossForeign.mul(12) : grossForeign.mul(12)
  const effectiveHourlyLocal = totalMonthlyHours.isZero() ? null : netLocal.div(totalMonthlyHours)
  return {
    grossForeign,
    platformFee,
    processingFee,
    transferFee,
    netForeign,
    grossLocal,
    netLocal,
    estimatedAfterTax: netLocal.minus(tax),
    monthlyProjectionForeign,
    annualProjectionForeign,
    effectiveHourlyLocal,
    totalMonthlyHours,
  }
}

export interface InvoiceLine {
  quantity: Decimal.Value
  unitPrice: Decimal.Value
}

export interface InvoiceInput {
  items: InvoiceLine[]
  discountPercent?: Decimal.Value
  taxPercent?: Decimal.Value
  processingFeePercent?: Decimal.Value
  fixedFee?: Decimal.Value
  exchangeRate?: Decimal.Value
}

export function calculateInvoice(input: InvoiceInput) {
  if (!input.items.length) throw new RangeError('Add at least one invoice line.')
  const subtotal = input.items.reduce(
    (sum, item, index) =>
      sum.plus(
        positive(item.quantity, `Item ${index + 1} quantity`).mul(
          nonNegative(item.unitPrice, `Item ${index + 1} price`),
        ),
      ),
    new Decimal(0),
  )
  const discount = subtotal.mul(percentage(input.discountPercent ?? 0, 'Discount')).div(100)
  const taxable = subtotal.minus(discount)
  const tax = taxable.mul(percentage(input.taxPercent ?? 0, 'Tax rate')).div(100)
  const invoiceTotal = taxable.plus(tax)
  const processingFee = invoiceTotal
    .mul(percentage(input.processingFeePercent ?? 0, 'Processing fee'))
    .div(100)
  const fixedFee = nonNegative(input.fixedFee ?? 0, 'Fixed fee')
  const netProceeds = invoiceTotal.minus(processingFee).minus(fixedFee)
  if (netProceeds.isNegative()) throw new RangeError('Fees cannot exceed the invoice total.')
  return {
    subtotal,
    discount,
    taxable,
    tax,
    invoiceTotal,
    processingFee,
    fixedFee,
    netProceeds,
    convertedNet: input.exchangeRate === undefined ? null : netProceeds.mul(positive(input.exchangeRate)),
  }
}

export interface LandedCostInput {
  productCost: Decimal.Value
  quantity: Decimal.Value
  shipping: Decimal.Value
  insurance: Decimal.Value
  handling: Decimal.Value
  dutyPercent: Decimal.Value
  taxPercent: Decimal.Value
  exchangeRate: Decimal.Value
  localTransport: Decimal.Value
}

export function calculateLandedCost(input: LandedCostInput) {
  const productCost = nonNegative(input.productCost, 'Product cost')
  const quantity = positive(input.quantity, 'Quantity')
  const shipping = nonNegative(input.shipping, 'Shipping')
  const insurance = nonNegative(input.insurance, 'Insurance')
  const handling = nonNegative(input.handling, 'Handling')
  const customsBase = productCost.plus(shipping).plus(insurance)
  const duty = customsBase.mul(percentage(input.dutyPercent, 'Duty rate')).div(100)
  const taxBase = customsBase.plus(duty).plus(handling)
  const tax = taxBase.mul(percentage(input.taxPercent, 'Tax rate')).div(100)
  const foreignTotal = taxBase.plus(tax)
  const localTransport = nonNegative(input.localTransport, 'Local transport')
  const localTotal = foreignTotal.mul(positive(input.exchangeRate)).plus(localTransport)
  return {
    customsBase,
    duty,
    tax,
    foreignTotal,
    localTransport,
    localTotal,
    perUnitLocal: localTotal.div(quantity),
    quantity,
  }
}

export interface PricingInput {
  unitCost: Decimal.Value
  quantity: Decimal.Value
  sellingPrice: Decimal.Value
  discountPercent: Decimal.Value
  sellingFeePercent: Decimal.Value
  extraExpenses: Decimal.Value
}

export function calculatePricing(input: PricingInput) {
  const unitCost = nonNegative(input.unitCost, 'Unit cost')
  const quantity = positive(input.quantity, 'Quantity')
  const listPrice = nonNegative(input.sellingPrice, 'Selling price')
  const discount = percentage(input.discountPercent, 'Discount')
  const fees = percentage(input.sellingFeePercent, 'Selling fees')
  const extraExpenses = nonNegative(input.extraExpenses, 'Additional expenses')
  const totalCost = unitCost.mul(quantity).plus(extraExpenses)
  const realizedPrice = listPrice.mul(new Decimal(1).minus(discount.div(100)))
  const revenue = realizedPrice.mul(quantity)
  const sellingFees = revenue.mul(fees).div(100)
  const netRevenue = revenue.minus(sellingFees)
  const profit = netRevenue.minus(totalCost)
  const markupPercent = totalCost.isZero() ? null : profit.div(totalCost).mul(100)
  const marginPercent = netRevenue.isZero() ? null : profit.div(netRevenue).mul(100)
  const denominator = new Decimal(1).minus(discount.div(100)).mul(new Decimal(1).minus(fees.div(100)))
  const breakEvenPrice = denominator.isZero() ? null : totalCost.div(quantity).div(denominator)
  return {
    totalCost,
    realizedPrice,
    revenue,
    sellingFees,
    netRevenue,
    profit,
    markupPercent,
    marginPercent,
    breakEvenPrice,
  }
}

export function travelBudgetSummary(
  budget: Decimal.Value,
  expenses: Array<{ amount: Decimal.Value; currency: string; planned: boolean }>,
  homeCurrency: string,
  destinationCurrency: string,
  exchangeRate: Decimal.Value,
  elapsedDays = 1,
) {
  const plannedBudget = nonNegative(budget, 'Travel budget')
  const rate = positive(exchangeRate)
  const convertToHome = (value: Decimal.Value, currency: string) => {
    const amount = nonNegative(value, 'Expense')
    if (currency === homeCurrency) return amount
    if (currency === destinationCurrency)
      return amount.div(rate).toDecimalPlaces(minorUnitDigits(homeCurrency), Decimal.ROUND_HALF_UP)
    throw new RangeError(`Expense currency ${currency} is not part of this trip.`)
  }
  const actualSpent = expenses
    .filter((item) => !item.planned)
    .reduce((sum, item) => sum.plus(convertToHome(item.amount, item.currency)), new Decimal(0))
  const planned = expenses
    .filter((item) => item.planned)
    .reduce((sum, item) => sum.plus(convertToHome(item.amount, item.currency)), new Decimal(0))
  const safeDays = Math.max(1, Math.floor(elapsedDays))
  const dailyAverage = actualSpent.div(safeDays)
  return {
    budget: plannedBudget,
    planned,
    actualSpent,
    remaining: plannedBudget.minus(actualSpent),
    spentInDestination: actualSpent.mul(rate),
    dailyAverage,
  }
}

export function triggeredByRate(
  current: Decimal.Value,
  threshold: Decimal.Value,
  condition: 'above' | 'below',
): boolean {
  const rate = positive(current, 'Observed exchange rate')
  const target = positive(threshold, 'Alert threshold')
  return condition === 'above' ? rate.greaterThanOrEqualTo(target) : rate.lessThanOrEqualTo(target)
}

export function sortRateHistory(points: Array<{ date: string; rate: Decimal.Value }>) {
  return [...points].sort((left, right) => left.date.localeCompare(right.date))
}
