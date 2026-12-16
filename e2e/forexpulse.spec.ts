import { expect, test, type Page } from '@playwright/test'

const TODAY = new Date().toISOString().slice(0, 10)
const USD_RATES: Record<string, number> = {
  USD: 1,
  PKR: 277.03,
  EUR: 0.93018,
  GBP: 0.77797,
  AED: 3.6725,
  SAR: 3.75,
  JPY: 161.93,
  CAD: 1.4422,
  AUD: 1.5534,
  NZD: 1.8662,
  CHF: 0.868,
  TRY: 51.27,
  QAR: 3.64,
  OMR: 0.3845,
  KWD: 0.3133,
  INR: 92.08,
  AFN: 66.78,
}
const METADATA: Record<string, { name: string; symbol: string }> = {
  USD: { name: 'United States Dollar', symbol: '$' },
  PKR: { name: 'Pakistani Rupee', symbol: '₨' },
  EUR: { name: 'Euro', symbol: '€' },
  GBP: { name: 'British Pound', symbol: '£' },
  AED: { name: 'United Arab Emirates Dirham', symbol: 'د.إ' },
  SAR: { name: 'Saudi Riyal', symbol: 'ر.س' },
  JPY: { name: 'Japanese Yen', symbol: '¥' },
  CAD: { name: 'Canadian Dollar', symbol: '$' },
  AUD: { name: 'Australian Dollar', symbol: '$' },
  NZD: { name: 'New Zealand Dollar', symbol: '$' },
  CHF: { name: 'Swiss Franc', symbol: 'CHF' },
  TRY: { name: 'Turkish Lira', symbol: '₺' },
  QAR: { name: 'Qatari Riyal', symbol: 'ر.ق' },
  OMR: { name: 'Omani Rial', symbol: 'ر.ع.' },
  KWD: { name: 'Kuwaiti Dinar', symbol: 'د.ك' },
  INR: { name: 'Indian Rupee', symbol: '₹' },
  AFN: { name: 'Afghan Afghani', symbol: '؋' },
}

function rateFor(base: string, quote: string) {
  return USD_RATES[quote] / USD_RATES[base]
}

function rateRows(base: string, date = TODAY, quote?: string) {
  const codes = quote ? [quote] : Object.keys(USD_RATES).filter((code) => code !== base)
  return codes
    .filter((code) => USD_RATES[code])
    .map((code) => ({ date, base, quote: code, rate: rateFor(base, code) }))
}

async function stubFrankfurter(page: Page) {
  await page.route('https://api.frankfurter.dev/v2/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    if (path.endsWith('/currencies')) {
      await route.fulfill({
        json: Object.entries(METADATA).map(([code, meta]) => ({
          iso_code: code,
          iso_numeric: null,
          name: meta.name,
          symbol: meta.symbol,
          type: 'currency',
          start_date: '1999-01-01',
          end_date: TODAY,
          providers: ['fixture'],
        })),
      })
      return
    }
    if (path.includes('/providers/sbp/rate/')) {
      await route.fulfill({ json: { date: TODAY, base: 'USD', quote: 'PKR', rate: 276.8 } })
      return
    }
    if (path.includes('/rate/')) {
      const [base, quote] = path
        .split('/')
        .slice(-2)
        .map((code) => code.toUpperCase())
      await route.fulfill({ json: { date: TODAY, base, quote, rate: rateFor(base, quote) } })
      return
    }
    if (path.endsWith('/rates')) {
      const base = (url.searchParams.get('base') || 'USD').toUpperCase()
      const from = url.searchParams.get('from')
      const to = url.searchParams.get('to') || TODAY
      const quote = url.searchParams.get('quotes')?.toUpperCase()
      if (from) {
        const start = new Date(`${from}T00:00:00Z`)
        const end = new Date(`${to}T00:00:00Z`)
        const rows = []
        for (let date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
          if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue
          const observationDate = date.toISOString().slice(0, 10)
          const quotes = quote ? [quote] : Object.keys(USD_RATES).filter((code) => code !== base)
          for (const target of quotes) {
            const multiplier = 1 + ((date.getTime() - start.getTime()) / 86_400_000) * 0.0001
            rows.push({
              date: observationDate,
              base,
              quote: target,
              rate: rateFor(base, target) * multiplier,
            })
          }
        }
        await route.fulfill({ json: rows })
        return
      }
      const asOf = url.searchParams.get('date') || TODAY
      await route.fulfill({ json: rateRows(base, asOf, quote) })
      return
    }
    await route.fulfill({ status: 404, json: { message: 'Fixture endpoint is not available.' } })
  })
}

test.beforeEach(async ({ page }) => {
  await stubFrankfurter(page)
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('forexpulse-e2e-initialized')) {
      sessionStorage.setItem('forexpulse-e2e-initialized', 'true')
      localStorage.clear()
      indexedDB.deleteDatabase('forexpulse-local-data')
    }
  })
})

test('USD to PKR converts immediately, swaps bidirectionally, and saves history', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Know your rates. Understand your money.' })).toBeVisible()
  await expect(page.getByLabel('USD amount')).toHaveValue('100')
  await expect(page.getByLabel('PKR converted amount')).toHaveValue('27703.00')
  await expect(page.getByRole('heading', { name: 'Convert to multiple currencies' })).toBeVisible()
  await expect(page.locator('.multi-result-row')).toHaveCount(4)
  await expect(page.locator('.multi-result-row').first()).toContainText('Pakistani Rupee')
  await page.getByRole('button', { name: /You receive: PKR/ }).click()
  await page.getByRole('combobox', { name: 'Search currencies' }).fill('USD')
  await page.getByRole('option', { name: 'USD, United States Dollar' }).click()
  await expect(page.getByLabel('USD converted amount')).toHaveValue('100.00')
  await page.getByRole('button', { name: /You receive: USD/ }).click()
  await page.getByRole('combobox', { name: 'Search currencies' }).fill('PKR')
  await page.getByRole('option', { name: 'PKR, Pakistani Rupee' }).click()
  await expect(page.getByLabel('PKR converted amount')).toHaveValue('27703.00')

  await page.getByRole('button', { name: 'Swap currencies' }).click()
  await expect(page.getByLabel('PKR amount')).toHaveValue('27703.00')
  await expect(page.getByLabel('USD converted amount')).toHaveValue('100.00')
  await page.getByRole('button', { name: 'Swap currencies' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Conversion saved to this browser.')).toBeVisible()
  await page.goto('/history')
  await expect(page.getByRole('heading', { name: 'Saved calculations & local records' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Delete 100(?:\.00)? USD → PKR/ })).toBeVisible()
})

test('rates, historical analysis, and normalized comparison routes load dated observations', async ({
  page,
}) => {
  await page.goto('/rates')
  await expect(page.getByRole('heading', { name: 'Exchange rates' })).toBeVisible()
  await expect(page.getByRole('table', { name: /Published currency exchange rates/ })).toContainText('PKR')

  await page.goto('/history')
  await expect(page.getByRole('heading', { name: 'Historical rate analytics' })).toBeVisible()
  await expect(page.getByText('Observation average')).toBeVisible()
  await expect(page.getByRole('table', { name: /Dated USD to PKR/ })).toBeVisible()

  await page.goto('/compare')
  await expect(page.getByRole('heading', { name: 'Compare currencies' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Normalized performance' })).toBeVisible()
  await expect(page.getByText('Start = 100')).toBeVisible()
})

test('freelance and remittance calculators use entered assumptions', async ({ page }) => {
  await page.goto('/freelance')
  await expect(page.getByRole('heading', { name: 'Estimate your take-home income' })).toBeVisible()
  await expect(page.getByText('Estimated receiving amount (PKR)')).toBeVisible()
  await page.getByRole('button', { name: 'Save scenario' }).click()
  await expect(page.getByText(/Scenario saved/)).toBeVisible()

  await page.goto('/remittance')
  await expect(page.getByRole('heading', { name: 'Compare remittance quotes' })).toBeVisible()
  await page.getByLabel('Provider or quote label').fill('Manual bank quote')
  await page.getByLabel('Quoted rate (1 USD to PKR)').fill('276.5')
  await page.getByRole('button', { name: 'Save this quote' }).click()
  await expect(page.getByRole('heading', { name: 'Manual bank quote' })).toBeVisible()
  await expect(page.getByText('Manually entered · saved')).toBeVisible()
})

test('travel budget can be created and records planned/actual expenses', async ({ page }) => {
  await page.goto('/travel')
  await page.getByRole('textbox', { name: 'Trip name' }).fill('London visit')
  await page.getByRole('textbox', { name: 'Destination', exact: true }).fill('London')
  await page.getByRole('textbox', { name: 'Budget (PKR)' }).fill('200000')
  await page.getByRole('button', { name: 'Create trip' }).click()
  await expect(page.getByRole('heading', { name: 'London visit' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Description' }).fill('Hotel deposit')
  await page.getByRole('textbox', { name: 'Amount' }).fill('100')
  await page.getByRole('button', { name: 'Add expense' }).click()
  await expect(page.getByRole('table', { name: /Planned and actual trip expenses/ })).toContainText(
    'Hotel deposit',
  )
  await expect(page.getByText('Actual spent')).toBeVisible()
})

test('rate watches trigger only after a fresh provider check and preserve observation dates', async ({
  page,
}) => {
  await page.goto('/alerts')
  await page.getByLabel('Threshold (PKR per 1 USD)').fill('275')
  await page.getByRole('button', { name: 'Save watch' }).click()
  await expect(page.getByText('USD/PKR watch saved on this device.')).toBeVisible()
  await page.getByRole('button', { name: 'Check now' }).click()
  await expect(page.getByText(/1 watch condition met/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Triggered history' })).toBeVisible()
  await expect(page.getByText(/observed 277\.03/)).toBeVisible()
})

test('business calculators show invoice, landed-cost and pricing results', async ({ page }) => {
  await page.goto('/business')
  await expect(page.getByRole('heading', { name: 'Business calculators' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Invoice summary' })).toBeVisible()
  await expect(page.getByText('Net proceeds estimate')).toBeVisible()
  await page.getByRole('tab', { name: 'Import landed cost' }).click()
  await expect(page.getByRole('heading', { name: 'Landed cost estimate' })).toBeVisible()
  await page.getByRole('tab', { name: 'Profit & margin' }).click()
  await expect(page.getByText('Markup on cost')).toBeVisible()
  await expect(page.getByText('Profit margin')).toBeVisible()
  await page.getByRole('button', { name: 'Save pricing scenario' }).click()
  await page.getByLabel('List selling price per unit').fill('1900')
  await page.getByRole('button', { name: 'Save pricing scenario' }).click()
  await page.getByRole('checkbox', { name: /Compare Pricing scenario at 1600 PKR/ }).check()
  await page.getByRole('checkbox', { name: /Compare Pricing scenario at 1900 PKR/ }).check()
  await expect(page.getByRole('heading', { name: 'Pricing scenario comparison' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Saved business scenario comparison' })).toContainText(
    'Rate used',
  )
})

test('holdings remain local and show an indicative converted value', async ({ page }) => {
  await page.goto('/holdings')
  await page.getByRole('textbox', { name: 'Amount recorded' }).fill('25')
  await page.getByRole('textbox', { name: /Acquisition rate/ }).fill('270')
  await page.getByRole('button', { name: 'Add balance' }).click()
  await expect(page.getByRole('table', { name: /Recorded currency holdings/ })).toContainText('25')
  await expect(page.getByRole('columnheader', { name: 'Indicative current value' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('table', { name: /Recorded currency holdings/ })).toContainText('25')
})

test('Pakistan hub keeps blended and SBP-source labels distinct', async ({ page }) => {
  await page.goto('/pakistan')
  await expect(page.getByRole('heading', { name: 'Currency references for Pakistan' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'SBP-sourced observation' })).toBeVisible()
  await expect(page.getByText('SBP provider series')).toBeVisible()
  await expect(page.getByText(/bank customer buying\/selling/)).toBeVisible()
})

test('PWA manifest declares installable ForexPulse branding and local icons', async ({ page, request }) => {
  await page.goto('/')
  const manifestResponse = await request.get('/manifest.webmanifest')
  expect(manifestResponse.ok()).toBe(true)
  const manifest = await manifestResponse.json()
  expect(manifest).toMatchObject({
    name: 'ForexPulse — Currency Intelligence',
    short_name: 'ForexPulse',
    display: 'standalone',
  })
  for (const icon of manifest.icons as Array<{ src: string; sizes: string; type: string }>) {
    const response = await request.get(icon.src)
    expect(response.ok()).toBe(true)
    expect(icon.type).toBe('image/png')
  }
})

test('settings exports and validates a local backup and explicit clearing confirms', async ({ page }) => {
  await page.goto('/settings')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export backup' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/forexpulse-backup-.*\.json/)

  const backup = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    settings: {
      theme: 'light',
      baseCurrency: 'EUR',
      quoteCurrency: 'PKR',
      homeCurrency: 'PKR',
      defaultAmount: '150',
      multiCurrencyQuotes: ['PKR', 'USD'],
      numberLocale: 'en-PK',
      showCurrencyCode: true,
      browserNotifications: false,
    },
    watchlist: { pairs: [{ base: 'EUR', quote: 'PKR' }], recentPairs: [] },
    rateWatches: { watches: [], history: [] },
    trips: [],
    holdings: [],
    calculations: [],
    remittanceQuotes: [],
    freelanceScenarios: [],
  }
  await page.locator('input[type="file"]').setInputFiles({
    name: 'forexpulse-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.getByRole('dialog', { name: 'Import validated backup?' })).toBeVisible()
  await page.getByRole('button', { name: 'Merge into this browser' }).click()
  await expect(page.getByRole('button', { name: /Default base currency: EUR/ })).toBeVisible()

  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Clear all local data' }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
})

test('offline state identifies cached observations and API failure does not invent a rate', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(page.getByLabel('PKR converted amount')).toHaveValue('27703.00')
  await expect(page.locator('.market-summary-card .source-chip')).toBeVisible()
  await context.setOffline(true)
  await page.getByRole('link', { name: 'Exchange rates' }).click()
  await expect(page.getByText(/Offline · cached rates/)).toBeVisible()
  await expect(page.getByText('Cached', { exact: true }).first()).toBeVisible()
  await context.setOffline(false)

  await page.unrouteAll({ behavior: 'wait' })
  await page.route('https://api.frankfurter.dev/v2/**', (route) => route.abort())
  await page.goto('/?from=AFN&to=PKR&amount=100')
  await expect(page.getByText(/Reference rate unavailable/).first()).toBeVisible({ timeout: 15000 })
  await expect(page.getByLabel('PKR converted amount')).toHaveValue('')
})

test('mobile navigation has no horizontal viewport overflow and settings apply theme', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/rates')
  await expect(page.getByRole('heading', { name: 'Exchange rates' })).toBeVisible()
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const responsiveDimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }))
    expect(responsiveDimensions.scroll, `Document overflow at ${width}px`).toBeLessThanOrEqual(
      responsiveDimensions.width + 1,
    )
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Quick navigation' })).toBeVisible()
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }))
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1)
  await page.getByRole('button', { name: 'Open navigation menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Application navigation' })).toBeVisible()
  await page.getByRole('link', { name: 'Settings & data' }).click()
  await page.getByRole('combobox', { name: /Theme/ }).selectOption('light')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})
