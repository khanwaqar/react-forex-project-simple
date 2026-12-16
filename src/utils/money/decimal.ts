import Decimal from 'decimal.js'

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -18, toExpPos: 24 })

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'ISK',
  'JPY',
  'KMF',
  'KRW',
  'PYG',
  'RWF',
  'UGX',
  'UYI',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
])
const THREE_DECIMAL_CURRENCIES = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND'])
const FOUR_DECIMAL_CURRENCIES = new Set(['CLF', 'UYW'])

export type DecimalInput = Decimal.Value

export class MoneyInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MoneyInputError'
  }
}

export function decimal(value: DecimalInput, label = 'Value'): Decimal {
  if (typeof value === 'string' && value.trim() === '') throw new MoneyInputError(`${label} is required.`)
  try {
    const result = new Decimal(value)
    if (!result.isFinite()) throw new MoneyInputError(`${label} must be a finite number.`)
    return result
  } catch (error) {
    if (error instanceof MoneyInputError) throw error
    throw new MoneyInputError(`${label} must be a valid number.`)
  }
}

export function nonNegative(value: DecimalInput, label = 'Amount'): Decimal {
  const result = decimal(value, label)
  if (result.isNegative()) throw new MoneyInputError(`${label} cannot be negative.`)
  return result
}

export function positive(value: DecimalInput, label = 'Exchange rate'): Decimal {
  const result = decimal(value, label)
  if (result.lte(0)) throw new MoneyInputError(`${label} must be greater than zero.`)
  return result
}

export function percentage(value: DecimalInput, label = 'Percentage'): Decimal {
  const result = nonNegative(value, label)
  if (result.greaterThan(100)) throw new MoneyInputError(`${label} must be between 0 and 100.`)
  return result
}

export function minorUnitDigits(currency: string, locale = 'en'): number {
  const code = currency.toUpperCase()
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3
  if (FOUR_DECIMAL_CURRENCIES.has(code)) return 4
  try {
    const intlDigits = new Intl.NumberFormat(locale, { style: 'currency', currency: code }).resolvedOptions()
      .maximumFractionDigits
    if (typeof intlDigits === 'number' && intlDigits > 2 && intlDigits <= 4) return intlDigits
  } catch {
    // Unknown or non-ISO codes use the common two-decimal display fallback.
  }
  return 2
}

export function roundForCurrency(value: DecimalInput, currency: string, locale = 'en'): Decimal {
  return decimal(value).toDecimalPlaces(minorUnitDigits(currency, locale), Decimal.ROUND_HALF_UP)
}

export function formatDecimal(value: DecimalInput, fractionDigits: number): string {
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 12) {
    throw new MoneyInputError('Display precision must be between 0 and 12 decimal places.')
  }
  return decimal(value).toDecimalPlaces(fractionDigits, Decimal.ROUND_HALF_UP).toFixed(fractionDigits)
}

export function asDecimalString(value: DecimalInput): string {
  return decimal(value).toString()
}
