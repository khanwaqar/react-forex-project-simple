export type UiLocale = 'en'
export type TextDirection = 'ltr' | 'rtl'

export interface LocaleMessages {
  appName: string
  tagline: string
  mainNavigation: string
  mobileNavigation: string
  offline: string
  rateSource: string
  notFinancialAdvice: string
  navigation: Record<string, string>
}
