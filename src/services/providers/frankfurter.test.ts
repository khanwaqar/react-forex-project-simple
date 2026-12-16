import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchCurrencies,
  fetchHistoricalRates,
  fetchLatestRates,
  fetchPairRate,
  fetchSbpRate,
  RateProviderError,
} from './frankfurter'

afterEach(() => vi.unstubAllGlobals())

describe('Frankfurter provider adapter', () => {
  it('validates and normalizes supported currency metadata', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              iso_code: 'PKR',
              iso_numeric: '586',
              name: 'Pakistani Rupee',
              symbol: '₨',
              type: 'currency',
              start_date: '1992-03-25',
              end_date: '2026-12-16',
              providers: ['SBP'],
            },
            {
              iso_code: 'BTC',
              iso_numeric: null,
              name: 'Bitcoin',
              symbol: '₿',
              type: 'crypto',
              start_date: null,
              end_date: null,
            },
            {
              iso_code: 'AAVE',
              iso_numeric: null,
              name: 'Aave',
              symbol: 'AAVE',
              type: 'crypto',
              start_date: null,
              end_date: null,
            },
          ]),
          { status: 200 },
        ),
      ),
    )
    const currencies = await fetchCurrencies()
    expect(currencies[0]).toMatchObject({ code: 'PKR', type: 'currency', providers: ['SBP'] })
    expect(currencies[1]).toMatchObject({ code: 'BTC', type: 'crypto' })
    expect(currencies[2]).toMatchObject({ code: 'AAVE', type: 'crypto' })
  })

  it('preserves the latest observation independently for each quote currency', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            { date: '2026-12-16', base: 'USD', quote: 'EUR', rate: 0.93 },
            { date: '2026-12-15', base: 'USD', quote: 'PKR', rate: 277 },
            { date: '2026-12-14', base: 'USD', quote: 'PKR', rate: 276.9 },
          ]),
          { status: 200 },
        ),
      ),
    )
    const result = await fetchLatestRates('USD')
    expect(result.date).toBe('2026-12-16')
    expect(result.rates).toMatchObject({ USD: '1', EUR: '0.93', PKR: '277' })
    expect(result.rateDates.PKR).toBe('2026-12-15')
  })

  it('maps pair and SBP provider endpoints as individually dated observations', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ date: '2026-12-16', base: 'USD', quote: 'PKR', rate: 277.03 }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ date: '2026-11-30', base: 'USD', quote: 'PKR', rate: 276.7071429 }), {
          status: 200,
        }),
      )
    vi.stubGlobal('fetch', fetchMock)
    const blended = await fetchPairRate('usd', 'pkr')
    const sbp = await fetchSbpRate('USD', 'PKR')
    expect(blended).toMatchObject({
      base: 'USD',
      quote: 'PKR',
      rate: '277.03',
      type: 'blended-reference',
      date: '2026-12-16',
    })
    expect(sbp).toMatchObject({
      rate: '276.7071429',
      date: '2026-11-30',
      type: 'provider-reference',
      sourceKey: 'SBP',
    })
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/providers/sbp/rate/usd/pkr')
  })

  it('returns a one-to-one identity for same-currency conversions without a network request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchPairRate('USD', 'USD')).resolves.toMatchObject({
      rate: '1',
      type: 'identity',
      source: 'Same-currency identity',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns actual observations for history and does not synthesize absent dates', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            { date: '2026-12-01', base: 'USD', quote: 'PKR', rate: 277.07 },
            { date: '2026-12-03', base: 'USD', quote: 'PKR', rate: 276.83 },
          ]),
          { status: 200 },
        ),
      ),
    )
    const points = await fetchHistoricalRates('USD', 'PKR', '2026-12-01', '2026-12-03')
    expect(points).toEqual([
      { date: '2026-12-01', rate: '277.07' },
      { date: '2026-12-03', rate: '276.83' },
    ])
    expect(points).toHaveLength(2)
  })

  it('surfaces rate limits instead of returning a placeholder value', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 429 })))
    await expect(fetchLatestRates('USD')).rejects.toBeInstanceOf(RateProviderError)
    await expect(fetchLatestRates('USD')).rejects.toThrow(/busy/)
  })
})
