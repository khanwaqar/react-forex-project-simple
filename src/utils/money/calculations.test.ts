import Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import {
  calculateFees,
  calculateFreelance,
  calculateInvoice,
  calculateLandedCost,
  calculatePricing,
  calculateRemittance,
  convertAmount,
  crossRate,
  percentageChange,
  reciprocalRate,
  sortRateHistory,
  travelBudgetSummary,
  triggeredByRate,
} from './calculations'
import {
  MoneyInputError,
  formatDecimal,
  minorUnitDigits,
  nonNegative,
  positive,
  roundForCurrency,
} from './decimal'

const equalDecimal = (actual: Decimal, expected: string) => expect(actual.eq(expected)).toBe(true)

describe('decimal currency arithmetic', () => {
  it('converts without binary floating-point artifacts and retains calculation precision', () => {
    equalDecimal(convertAmount('100.10', '277.03'), '27730.703')
    equalDecimal(convertAmount('0.1', '0.2'), '0.02')
    equalDecimal(convertAmount('0', '277.03'), '0')
  })

  it('supports reciprocal and pivot cross rates', () => {
    equalDecimal(reciprocalRate('4'), '0.25')
    equalDecimal(crossRate('0.9', '277'), new Decimal(277).div('0.9').toString())
  })

  it('rejects invalid, negative and zero exchange rates', () => {
    expect(() => nonNegative('-0.01', 'Amount')).toThrow(MoneyInputError)
    expect(() => positive('0', 'Exchange rate')).toThrow(/greater than zero/)
    expect(() => convertAmount('1', Number.NaN)).toThrow(MoneyInputError)
  })

  it('uses ISO currency minor digits and half-up display rounding separately from calculations', () => {
    expect(minorUnitDigits('USD')).toBe(2)
    expect(minorUnitDigits('JPY')).toBe(0)
    expect(minorUnitDigits('KWD')).toBe(3)
    expect(minorUnitDigits('CLF')).toBe(4)
    equalDecimal(roundForCurrency('1.005', 'USD'), '1.01')
    equalDecimal(roundForCurrency('1.5', 'JPY'), '2')
    expect(formatDecimal('1.005', 2)).toBe('1.01')
    expect(formatDecimal('12.1', 3)).toBe('12.100')
  })

  it('calculates percentage movement with zero-baseline handling', () => {
    equalDecimal(percentageChange('100', '110')!, '10')
    equalDecimal(percentageChange('100', '90')!, '-10')
    expect(percentageChange('0', '10')).toBeNull()
  })
})

describe('fees and remittance', () => {
  it('combines percentage and fixed fees explicitly', () => {
    const result = calculateFees({ amount: '1000', percentageFee: '2.9', fixedFee: '5' })
    equalDecimal(result.percentageFee, '29')
    equalDecimal(result.totalFee, '34')
    equalDecimal(result.net, '966')
  })

  it('compares deduct-from-send and add-on fee methods', () => {
    const deducted = calculateRemittance({
      amount: '1000',
      rate: '277',
      percentageFee: '3',
      fixedFee: '4',
      feeMode: 'deduct',
      recipientFee: '10',
    })
    equalDecimal(deducted.senderPaid, '1000')
    equalDecimal(deducted.recipientNet, '267572')
    const added = calculateRemittance({
      amount: '1000',
      rate: '277',
      percentageFee: '3',
      fixedFee: '4',
      feeMode: 'add',
    })
    equalDecimal(added.senderPaid, '1034')
    equalDecimal(added.net, '1000')
    equalDecimal(added.recipientNet, '277000')
    equalDecimal(added.effectiveRate!, new Decimal(277000).div(1034).toString())
  })

  it('rejects fee totals above transfer value and receiving fees above payout', () => {
    expect(() =>
      calculateRemittance({ amount: '10', rate: '280', fixedFee: '11', feeMode: 'deduct' }),
    ).toThrow(/cannot exceed/)
    expect(() =>
      calculateRemittance({ amount: '10', rate: '2', recipientFee: '21', feeMode: 'add' }),
    ).toThrow(/cannot exceed/)
  })
})

describe('freelance estimate', () => {
  it('projects hourly income, itemizes fees and applies only entered tax', () => {
    const result = calculateFreelance({
      mode: 'hourly',
      amount: '25',
      hoursPerDay: '8',
      workDaysPerMonth: '20',
      platformFeePercent: '10',
      processingFeePercent: '2',
      fixedTransferFee: '5',
      exchangeRate: '277',
      taxPercent: '10',
    })
    equalDecimal(result.grossForeign, '4000')
    equalDecimal(result.platformFee, '400')
    equalDecimal(result.processingFee, '80')
    equalDecimal(result.netForeign, '3515')
    equalDecimal(result.netLocal, '973655')
    equalDecimal(result.estimatedAfterTax, '876289.5')
    equalDecimal(result.annualProjectionForeign, '48000')
  })

  it('rejects fee percentages above one hundred and fees exceeding income', () => {
    expect(() =>
      calculateFreelance({ mode: 'monthly', amount: '100', exchangeRate: '1', platformFeePercent: '101' }),
    ).toThrow(/between 0 and 100/)
    expect(() =>
      calculateFreelance({ mode: 'monthly', amount: '100', exchangeRate: '1', fixedTransferFee: '101' }),
    ).toThrow(/cannot exceed/)
  })
})

describe('business calculators', () => {
  it('calculates invoice discounts, entered taxes, fees and converted net proceeds', () => {
    const result = calculateInvoice({
      items: [
        { quantity: '2', unitPrice: '100' },
        { quantity: '1', unitPrice: '50' },
      ],
      discountPercent: '10',
      taxPercent: '5',
      processingFeePercent: '2',
      fixedFee: '1',
      exchangeRate: '2',
    })
    equalDecimal(result.subtotal, '250')
    equalDecimal(result.discount, '25')
    equalDecimal(result.tax, '11.25')
    equalDecimal(result.invoiceTotal, '236.25')
    equalDecimal(result.netProceeds, '230.525')
    equalDecimal(result.convertedNet!, '461.05')
    expect(() => calculateInvoice({ items: [] })).toThrow(/at least one/)
  })

  it('calculates landed costs and per-unit amounts from entered duties and taxes', () => {
    const result = calculateLandedCost({
      productCost: '1000',
      quantity: '10',
      shipping: '100',
      insurance: '10',
      handling: '5',
      dutyPercent: '10',
      taxPercent: '5',
      exchangeRate: '280',
      localTransport: '30',
    })
    equalDecimal(result.duty, '111')
    equalDecimal(result.tax, '61.3')
    equalDecimal(result.foreignTotal, '1287.3')
    equalDecimal(result.localTotal, '360474')
    equalDecimal(result.perUnitLocal, '36047.4')
  })

  it('distinguishes markup from margin and calculates break-even price', () => {
    const result = calculatePricing({
      unitCost: '1000',
      quantity: '10',
      sellingPrice: '1600',
      discountPercent: '10',
      sellingFeePercent: '2',
      extraExpenses: '50',
    })
    equalDecimal(result.totalCost, '10050')
    equalDecimal(result.revenue, '14400')
    equalDecimal(result.sellingFees, '288')
    equalDecimal(result.netRevenue, '14112')
    equalDecimal(result.profit, '4062')
    equalDecimal(result.markupPercent!, new Decimal(4062).div(10050).mul(100).toString())
    equalDecimal(result.marginPercent!, new Decimal(4062).div(14112).mul(100).toString())
    equalDecimal(result.breakEvenPrice!, new Decimal(1005).div('0.9').div('0.98').toString())
  })
})

describe('travel and threshold utilities', () => {
  it('converts mixed home/destination expenses and separates planned from actual', () => {
    const result = travelBudgetSummary(
      '100000',
      [
        { amount: '100', currency: 'USD', planned: false },
        { amount: '10000', currency: 'PKR', planned: false },
        { amount: '50', currency: 'USD', planned: true },
      ],
      'PKR',
      'USD',
      '0.003610108303249097',
      10,
    )
    equalDecimal(result.actualSpent, '37700')
    equalDecimal(result.planned, '13850')
    equalDecimal(result.remaining, '62300')
    equalDecimal(result.dailyAverage, '3770')
  })

  it('triggers thresholds inclusively and sorts observations by date', () => {
    expect(triggeredByRate('277', '277', 'above')).toBe(true)
    expect(triggeredByRate('276', '277', 'above')).toBe(false)
    expect(triggeredByRate('277', '277', 'below')).toBe(true)
    expect(
      sortRateHistory([
        { date: '2026-12-03', rate: '3' },
        { date: '2026-12-01', rate: '1' },
      ]).map((point) => point.date),
    ).toEqual(['2026-12-01', '2026-12-03'])
  })
})
