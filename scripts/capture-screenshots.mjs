import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from '@playwright/test'

const previewBase = process.env.FOREXPULSE_SCREENSHOT_URL?.replace(/\/$/, '')
const localBase = 'http://127.0.0.1:4173'
let server
let browser

async function startLocalPreview() {
  server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore',
  })
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error('Vite preview server exited before it became ready.')
    try {
      const response = await fetch(localBase)
      if (response.ok) return
    } catch {
      await delay(500)
    }
  }
  throw new Error('Timed out starting the production preview server.')
}

async function waitForLiveDashboard(page, base) {
  await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60_000 })
  await page
    .getByRole('heading', { name: 'Know your rates. Understand your money.' })
    .waitFor({ timeout: 20_000 })
  await page.locator('.converter-card').waitFor({ timeout: 35_000 })
  await page.waitForFunction(
    () => {
      const field = document.querySelector('[aria-label="PKR converted amount"]')
      return Boolean(field?.value)
    },
    { timeout: 35_000 },
  )
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('button[aria-label^="You send:"]')].some(
        (button) => !button.disabled && button.getAttribute('aria-label')?.includes('United States Dollar'),
      ),
    { timeout: 35_000 },
  )
  await page.locator('.market-summary-card .source-chip').waitFor({ timeout: 35_000 })
  await page.locator('.multi-result-row').first().waitFor({ timeout: 35_000 })
}

async function capture(page, name, options = {}) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await page.screenshot({
    path: `docs/screenshots/${name}.png`,
    fullPage: false,
    animations: 'disabled',
    ...options,
  })
  console.log(`Captured docs/screenshots/${name}.png`)
}

try {
  if (!previewBase) await startLocalPreview()
  const base = previewBase || localBase
  browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  const pageErrors = []
  const consoleErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })

  await waitForLiveDashboard(page, base)
  await capture(page, 'forexpulse-desktop-dashboard')
  await page
    .locator('.converter-card')
    .screenshot({ path: 'docs/screenshots/forexpulse-currency-converter.png', animations: 'disabled' })

  await page.goto(`${base}/settings`, { waitUntil: 'networkidle' })
  await page.getByRole('combobox', { name: /Theme/ }).selectOption('light')
  await page.goto(`${base}/`, { waitUntil: 'networkidle' })
  await page.locator('.converter-card').waitFor({ timeout: 35_000 })
  await capture(page, 'forexpulse-light-mode')

  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  await capture(page, 'forexpulse-dark-mode')
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  await page.setViewportSize({ width: 390, height: 844 })
  await capture(page, 'forexpulse-mobile-dashboard')

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(`${base}/history`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Historical rate analytics' }).waitFor()
  await page.getByRole('table', { name: /Dated USD to PKR/ }).waitFor()
  await capture(page, 'forexpulse-historical-rates')

  await page.goto(`${base}/compare`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Normalized performance' }).waitFor()
  await capture(page, 'forexpulse-currency-comparison')

  await page.goto(`${base}/freelance`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Estimate your take-home income' }).waitFor()
  await page.locator('.calculator-results-card').waitFor()
  await capture(page, 'forexpulse-freelance-calculator')

  await page.goto(`${base}/remittance`, { waitUntil: 'networkidle' })
  await page.getByLabel('Provider or quote label').fill('Illustrative manual quote')
  await page.getByRole('button', { name: 'Use dated reference rate' }).waitFor({ state: 'visible' })
  await page.getByRole('button', { name: 'Use dated reference rate' }).click()
  await page.getByLabel('Transfer fee %').fill('1.2')
  await page.getByLabel('Fixed fee (USD)').fill('4')
  await page.getByRole('button', { name: 'Save this quote' }).click()
  await page.getByRole('heading', { name: 'Illustrative manual quote' }).waitFor()
  await capture(page, 'forexpulse-remittance-comparison')

  await page.goto(`${base}/travel`, { waitUntil: 'networkidle' })
  await page.getByLabel('Trip name').fill('Travel planning example')
  await page.getByLabel('Destination', { exact: true }).fill('Dubai')
  await page.getByRole('button', { name: /Destination currency:/ }).click()
  await page.getByRole('combobox', { name: 'Search currencies' }).fill('AED')
  await page.getByRole('option', { name: /AED,/ }).click()
  await page.getByLabel('Budget (PKR)').fill('250000')
  await page.getByRole('button', { name: 'Create trip' }).click()
  await page.getByRole('heading', { name: 'Travel planning example' }).waitFor()
  await page.getByLabel('Description').fill('Hotel estimate')
  await page.getByLabel('Amount').fill('250')
  await page.getByRole('button', { name: 'Add expense' }).click()
  await page.getByRole('table', { name: /Planned and actual trip expenses/ }).waitFor()
  await capture(page, 'forexpulse-travel-budget')

  await page.goto(`${base}/business`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Business calculators' }).waitFor()
  await page.getByText('Net proceeds estimate').waitFor()
  await capture(page, 'forexpulse-business-calculators')

  await page.goto(`${base}/holdings`, { waitUntil: 'networkidle' })
  await page.getByLabel('Amount recorded').fill('250')
  await page.getByLabel(/Acquisition rate/).fill('275')
  await page.getByRole('button', { name: 'Add balance' }).click()
  await page.getByRole('table', { name: /Recorded currency holdings/ }).waitFor()
  await capture(page, 'forexpulse-holdings')

  await page.goto(`${base}/pakistan`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'SBP-sourced observation' }).waitFor()
  await capture(page, 'forexpulse-pakistan-currency-hub')

  if (pageErrors.length || consoleErrors.length)
    console.error(`Browser console errors: ${consoleErrors.join('; ')}`)
  if (pageErrors.length || consoleErrors.length)
    throw new Error(
      `Browser errors during screenshot capture: ${[...pageErrors, ...consoleErrors].join('; ')}`,
    )
} finally {
  await browser?.close()
  if (server && server.exitCode === null) server.kill('SIGTERM')
}
