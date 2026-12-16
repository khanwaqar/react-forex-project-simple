import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from './csv'

describe('CSV export safety', () => {
  it.each(['=1+1', '+SUM(A1:A2)', '-cmd', '@import', '   =1+1', '\t=1+1'])(
    'neutralizes formula-leading cell %j',
    (value) => {
      expect(csvCell(value)).toMatch(/^"'/)
    },
  )

  it('quotes embedded commas, quotes and newlines', () => {
    expect(csvCell('bank, "quote"')).toBe('"bank, ""quote"""')
    expect(toCsv(['Currency', 'Amount'], [['PKR', '1,000']])).toBe('"Currency","Amount"\r\n"PKR","1,000"')
  })
})
