import { useQuery } from '@tanstack/react-query'
import {
  fetchCurrencies,
  fetchHistoricalRates,
  fetchLatestRates,
  fetchPairRate,
  fetchRatesAt,
  fetchSbpRate,
} from '../services/providers/frankfurter'

export const rateKeys = {
  currencies: ['currencies'] as const,
  latest: (base: string) => ['rates', base.toUpperCase()] as const,
  asOf: (base: string, date: string) => ['rates-at', base.toUpperCase(), date] as const,
  pair: (base: string, quote: string) => ['pair-rate', base.toUpperCase(), quote.toUpperCase()] as const,
  history: (base: string, quote: string, from: string, to: string) =>
    ['rate-history', base.toUpperCase(), quote.toUpperCase(), from, to] as const,
  sbp: (base: string, quote: string) => ['sbp-rate', base.toUpperCase(), quote.toUpperCase()] as const,
}

export function useCurrencies() {
  return useQuery({
    queryKey: rateKeys.currencies,
    queryFn: ({ signal }) => fetchCurrencies(signal),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
    meta: { persist: true },
  })
}

export function useLatestRates(base: string, enabled = true) {
  return useQuery({
    queryKey: rateKeys.latest(base),
    queryFn: ({ signal }) => fetchLatestRates(base, signal),
    enabled: enabled && /^[A-Z]{3}$/i.test(base),
    staleTime: 60 * 60 * 1000,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
    meta: { persist: true },
  })
}

export function useRatesAt(base: string, date: string, enabled = true) {
  return useQuery({
    queryKey: rateKeys.asOf(base, date),
    queryFn: ({ signal }) => fetchRatesAt(base, date, signal),
    enabled: enabled && Boolean(date),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
    meta: { persist: true },
  })
}

export function usePairRate(base: string, quote: string, enabled = true) {
  return useQuery({
    queryKey: rateKeys.pair(base, quote),
    queryFn: ({ signal }) => fetchPairRate(base, quote, signal),
    enabled: enabled && /^[A-Z]{3}$/i.test(base) && /^[A-Z]{3}$/i.test(quote),
    staleTime: 60 * 60 * 1000,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
    meta: { persist: true },
  })
}

export function useHistoricalRates(base: string, quote: string, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: rateKeys.history(base, quote, from, to),
    queryFn: ({ signal }) => fetchHistoricalRates(base, quote, from, to, signal),
    enabled: enabled && Boolean(from && to && from <= to),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
    meta: { persist: true },
  })
}

export function useSbpRate(base: string, quote: string, enabled = true) {
  return useQuery({
    queryKey: rateKeys.sbp(base, quote),
    queryFn: ({ signal }) => fetchSbpRate(base, quote, signal),
    enabled,
    staleTime: 12 * 60 * 60 * 1000,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
    meta: { persist: true },
  })
}
