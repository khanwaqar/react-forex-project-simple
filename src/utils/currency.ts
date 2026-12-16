import type { CurrencyMeta } from '../types/currency'

const CURRENCY_REGIONS: Record<string, string> = {
  USD: 'US',
  PKR: 'PK',
  EUR: 'EU',
  GBP: 'GB',
  AED: 'AE',
  SAR: 'SA',
  CNY: 'CN',
  JPY: 'JP',
  CAD: 'CA',
  AUD: 'AU',
  NZD: 'NZ',
  CHF: 'CH',
  TRY: 'TR',
  QAR: 'QA',
  OMR: 'OM',
  KWD: 'KW',
  INR: 'IN',
  AFN: 'AF',
  BDT: 'BD',
  LKR: 'LK',
  MYR: 'MY',
  SGD: 'SG',
  PHP: 'PH',
  THB: 'TH',
  IDR: 'ID',
  KRW: 'KR',
  VND: 'VN',
  NPR: 'NP',
  BHD: 'BH',
  JOD: 'JO',
  EGP: 'EG',
  ZAR: 'ZA',
  BRL: 'BR',
  MXN: 'MX',
  RUB: 'RU',
  SEK: 'SE',
  NOK: 'NO',
  DKK: 'DK',
  PLN: 'PL',
  CZK: 'CZ',
  HUF: 'HU',
  ILS: 'IL',
  NGN: 'NG',
  KES: 'KE',
  GHS: 'GH',
  MAD: 'MA',
  TZS: 'TZ',
  XOF: 'SN',
  XAF: 'CM',
}

export function currencyFlag(code: string): string | null {
  const region = CURRENCY_REGIONS[code.toUpperCase()]
  if (!region || region === 'EU') return region === 'EU' ? '🇪🇺' : null
  return [...region].map((character) => String.fromCodePoint(character.charCodeAt(0) + 127397)).join('')
}

export function currencyName(currency: CurrencyMeta | undefined, code: string, locale = 'en'): string {
  if (currency?.name) return currency.name
  try {
    return new Intl.DisplayNames([locale], { type: 'currency' }).of(code.toUpperCase()) || code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

export function currencySymbol(currency: CurrencyMeta | undefined, code: string, locale = 'en'): string {
  if (currency?.symbol) return currency.symbol
  try {
    return (
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: code.toUpperCase(),
        maximumFractionDigits: 0,
      })
        .formatToParts(0)
        .find((part) => part.type === 'currency')?.value || code.toUpperCase()
    )
  } catch {
    return code.toUpperCase()
  }
}

export function isVerifiedCurrency(currency: CurrencyMeta): boolean {
  return currency.type === 'currency' && /^[A-Z]{3}$/.test(currency.code)
}
