import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ConverterPanel from './ConverterPanel'
import { useSettingsStore } from '../../stores/settingsStore'
import RateSource from './RateSource'
import type { ReactNode } from 'react'

const metadata = [
  {
    iso_code: 'USD',
    iso_numeric: '840',
    name: 'United States Dollar',
    symbol: '$',
    type: 'currency',
    providers: ['TEST'],
  },
  {
    iso_code: 'PKR',
    iso_numeric: '586',
    name: 'Pakistani Rupee',
    symbol: '₨',
    type: 'currency',
    providers: ['TEST'],
  },
  { iso_code: 'EUR', iso_numeric: '978', name: 'Euro', symbol: '€', type: 'currency', providers: ['TEST'] },
]
const testRates: Record<string, number> = { USD: 1, PKR: 277.03, EUR: 0.93 }

function Wrapper({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  localStorage.clear()
  useSettingsStore.getState().update({
    baseCurrency: 'USD',
    quoteCurrency: 'PKR',
    defaultAmount: '100',
    numberLocale: 'en-US',
    showCurrencyCode: true,
  })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/currencies')) return new Response(JSON.stringify(metadata), { status: 200 })
      if (url.pathname.includes('/rate/')) {
        const parts = url.pathname
          .split('/')
          .slice(-2)
          .map((code) => code.toUpperCase())
        const base = parts[0] ?? 'USD'
        const quote = parts[1] ?? 'USD'
        const baseRate = testRates[base] ?? 1
        const quoteRate = testRates[quote] ?? 1
        return new Response(JSON.stringify({ date: '2026-12-16', base, quote, rate: quoteRate / baseRate }), {
          status: 200,
        })
      }
      return new Response('', { status: 404 })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ConverterPanel', () => {
  it('converts immediately and preserves quote precision', async () => {
    render(<ConverterPanel />, { wrapper: Wrapper })
    const source = screen.getByRole('textbox', { name: 'USD amount' })
    const target = screen.getByRole('textbox', { name: 'PKR converted amount' })
    await waitFor(() => expect(target).toHaveValue('27703.00'))

    fireEvent.change(source, { target: { value: '250.10' } })
    await waitFor(() => expect(target).toHaveValue('69285.20'))
  })

  it('labels cached provider observations with their publication and retrieval context', () => {
    render(
      <RateSource
        observation={{
          base: 'USD',
          quote: 'PKR',
          rate: '277.03',
          date: '2026-12-16',
          source: 'Frankfurter reference',
          type: 'blended-reference',
          fetchedAt: '2026-12-16T12:30:00.000Z',
        }}
        cached
      />,
    )
    expect(screen.getByText(/Frankfurter reference/)).toBeInTheDocument()
    expect(screen.getByText('Cached')).toBeInTheDocument()
    expect(screen.getByText(/Dec 16, 2026/)).toBeInTheDocument()
  })
})
