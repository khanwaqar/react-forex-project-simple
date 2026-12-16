import { describe, expect, it } from 'vitest'
import { formatCurrency, formatDate, formatNumber, formatPercent } from './format'

describe('financial formatting', () => {
  it('preserves exact large integer grouping and currency fraction digits', () => {
    const formatted = formatCurrency('12345678901234567890.99', 'USD', 'en-US', true)
    expect(formatted).toContain('12,345,678,901,234,567,890.99')
    expect(formatCurrency('1.005', 'USD', 'en-US')).toContain('1.01')
    expect(formatCurrency('1.5', 'JPY', 'en-US')).toContain('2')
  })

  it('formats localized amounts and percentages', () => {
    expect(formatNumber('12345.6', 'en-US', 1)).toBe('12,345.6')
    expect(formatPercent('12.345', 'en-US', 2)).toBe('12.35%')
  })

  it('formats calendar dates in UTC and detects invalid dates', () => {
    expect(formatDate('2026-12-16', 'en', { year: 'numeric' })).toContain('2026')
    expect(formatDate('invalid')).toBe('Date unavailable')
  })
})
