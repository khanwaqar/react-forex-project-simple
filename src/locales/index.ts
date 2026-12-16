import { english } from './en'
import type { TextDirection, UiLocale } from './types'

export { english }
export type { LocaleMessages, TextDirection, UiLocale } from './types'

export function messagesFor(locale: UiLocale = 'en') {
  return locale === 'en' ? english : english
}

/** Keep locale direction independent from number formatting preferences for future Urdu/RTL support. */
export function directionFor(locale: string): TextDirection {
  return /^(ar|ur|fa|he)(-|$)/i.test(locale) ? 'rtl' : 'ltr'
}
