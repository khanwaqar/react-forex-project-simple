import Decimal from 'decimal.js'
import { decimal, minorUnitDigits, roundForCurrency } from './decimal'

export function formatCurrency(
  value: Decimal.Value,
  currency: string,
  locale = 'en-PK',
  showCurrencyCode = false,
): string {
  const normalized = currency.toUpperCase()
  const rounded = roundForCurrency(value, normalized, locale)
  const digits = minorUnitDigits(normalized, locale)
  const fixed = rounded.abs().toFixed(digits)
  const [integerPart = '0', fractionPart = ''] = fixed.split('.')

  try {
    const currencyFormatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: normalized,
      currencyDisplay: showCurrencyCode ? 'code' : 'narrowSymbol',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    const integerParts = new Intl.NumberFormat(locale, {
      useGrouping: true,
      maximumFractionDigits: 0,
    }).formatToParts(BigInt(integerPart))
    const template = currencyFormatter.formatToParts(rounded.isNegative() ? -0 : 0)
    let inserted = false
    let output = ''
    for (const part of template) {
      if (part.type === 'integer' && !inserted) {
        output += integerParts.map((integerPartToken) => integerPartToken.value).join('')
        if (digits > 0) {
          output += template.find((token) => token.type === 'decimal')?.value || '.'
          output += fractionPart
        }
        inserted = true
      } else if (['integer', 'group', 'decimal', 'fraction'].includes(part.type)) {
        continue
      } else {
        output += part.value
      }
    }
    return output
  } catch {
    const fraction = digits > 0 ? `.${fractionPart}` : ''
    return `${rounded.isNegative() ? '-' : ''}${integerPart}${fraction} ${normalized}`
  }
}

export function formatNumber(value: Decimal.Value, locale = 'en-PK', maximumFractionDigits = 2): string {
  const amount = decimal(value)
  const rounded = amount.toDecimalPlaces(maximumFractionDigits, Decimal.ROUND_HALF_UP)
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(rounded.toNumber())
}

export function formatPercent(value: Decimal.Value, locale = 'en-PK', fractionDigits = 2): string {
  return `${formatNumber(value, locale, fractionDigits)}%`
}

export function formatDate(date: string, locale = 'en', options: Intl.DateTimeFormatOptions = {}): string {
  const parsed = new Date(`${date}T12:00:00Z`)
  if (!Number.isFinite(parsed.getTime())) return 'Date unavailable'
  const hasExplicitFields = Object.keys(options).length > 0
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    ...(hasExplicitFields ? options : { dateStyle: 'medium' }),
  }).format(parsed)
}
