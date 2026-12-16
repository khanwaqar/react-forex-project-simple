import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import CurrencySelector from './CurrencySelector'
import type { CurrencyMeta } from '../../types/currency'

const currencies: CurrencyMeta[] = [
  {
    code: 'USD',
    name: 'United States Dollar',
    symbol: '$',
    type: 'currency',
    numericCode: '840',
    firstDate: null,
    lastDate: null,
    providers: [],
  },
  {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    type: 'currency',
    numericCode: '978',
    firstDate: null,
    lastDate: null,
    providers: [],
  },
  {
    code: 'PKR',
    name: 'Pakistani Rupee',
    symbol: '₨',
    type: 'currency',
    numericCode: '586',
    firstDate: null,
    lastDate: null,
    providers: [],
  },
  {
    code: 'BTC',
    name: 'Bitcoin',
    symbol: '₿',
    type: 'crypto',
    numericCode: null,
    firstDate: null,
    lastDate: null,
    providers: [],
  },
]

describe('CurrencySelector', () => {
  it('filters verified currency choices by name/code and returns the chosen currency', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<CurrencySelector label="Base currency" value="USD" currencies={currencies} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Base currency: USD/ }))
    const search = screen.getByRole('combobox', { name: 'Search currencies' })
    await user.type(search, 'euro')
    const option = screen.getByRole('option', { name: /EUR, Euro/ })
    expect(option).toBeVisible()
    expect(screen.queryByRole('option', { name: /BTC Bitcoin/ })).not.toBeInTheDocument()
    await user.click(option)
    expect(onChange).toHaveBeenCalledWith('EUR')
  })

  it('supports arrow-key selection and escape dismissal', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <CurrencySelector label="Quote currency" value="USD" currencies={currencies} onChange={onChange} />,
    )
    await user.click(screen.getByRole('button', { name: /Quote currency/ }))
    const search = screen.getByRole('combobox', { name: 'Search currencies' })
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('EUR')
    await user.click(screen.getByRole('button', { name: /Quote currency/ }))
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search currencies' }), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
