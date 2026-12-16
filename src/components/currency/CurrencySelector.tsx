import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import type { CurrencyMeta } from '../../types/currency'
import { currencyFlag, currencySymbol } from '../../utils/currency'

interface CurrencySelectorProps {
  value: string
  onChange: (code: string) => void
  currencies: CurrencyMeta[]
  label: string
  disabled?: boolean
  compact?: boolean
  allowedCodes?: string[]
}

function CurrencyLabel({ currency, valueId }: { currency: CurrencyMeta; valueId?: string }) {
  const flag = currencyFlag(currency.code)
  return (
    <>
      <span className="currency-flag" aria-hidden="true">
        {flag || '◈'}
      </span>
      <span className="currency-option-copy" id={valueId}>
        <strong>{currency.code}</strong>
        <small>{currency.name}</small>
      </span>
    </>
  )
}

export default function CurrencySelector({
  value,
  onChange,
  currencies,
  label,
  disabled,
  compact,
  allowedCodes,
}: CurrencySelectorProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const wrapper = useRef<HTMLDivElement>(null)
  const selected = currencies.find((currency) => currency.code === value)
  const candidates = useMemo(() => {
    const allowed = allowedCodes ? new Set(allowedCodes) : null
    const query = search.trim().toLowerCase()
    return currencies
      .filter((currency) => currency.type === 'currency' && (!allowed || allowed.has(currency.code)))
      .filter(
        (currency) =>
          !query ||
          `${currency.code} ${currency.name} ${currency.symbol || ''}`.toLowerCase().includes(query),
      )
      .slice(0, 80)
  }, [allowedCodes, currencies, search])

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])

  function select(code: string) {
    onChange(code)
    setOpen(false)
    setSearch('')
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      setOpen(false)
      setSearch('')
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => Math.min(index + 1, candidates.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(0, index - 1))
    } else if (event.key === 'Enter' && open && candidates[activeIndex]) {
      event.preventDefault()
      select(candidates[activeIndex].code)
    }
  }

  return (
    <div
      className={`currency-selector ${compact ? 'currency-selector-compact' : ''}`}
      ref={wrapper}
      onKeyDown={handleKeyDown}
    >
      <span className="field-label" id={`${id}-label`}>
        {label}
      </span>
      <button
        type="button"
        className="currency-selector-trigger"
        aria-label={`${label}: ${selected ? `${selected.code}, ${selected.name}` : value || 'choose a currency'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        disabled={disabled || currencies.length === 0}
        onClick={() => {
          setOpen((currentOpen) => !currentOpen)
          setActiveIndex(0)
        }}
      >
        {selected ? (
          <CurrencyLabel currency={selected} valueId={`${id}-value`} />
        ) : (
          <span className="currency-option-copy" id={`${id}-value`}>
            <strong>{value || 'Select currency'}</strong>
            <small>Loading currency list</small>
          </span>
        )}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="currency-popover">
          <label className="currency-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search currencies</span>
            <input
              id={`${id}-search`}
              role="combobox"
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-expanded="true"
              autoFocus
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setActiveIndex(0)
              }}
              placeholder="Search code or name"
              aria-controls={`${id}-list`}
              aria-activedescendant={
                candidates[activeIndex] ? `${id}-option-${candidates[activeIndex].code}` : undefined
              }
            />
          </label>
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label={`${label} currency choices`}
            className="currency-options"
          >
            {candidates.map((currency, index) => (
              <li key={currency.code}>
                <button
                  type="button"
                  role="option"
                  id={`${id}-option-${currency.code}`}
                  aria-selected={currency.code === value}
                  aria-label={`${currency.code}, ${currency.name}`}
                  className={index === activeIndex ? 'currency-option is-active' : 'currency-option'}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => select(currency.code)}
                >
                  <CurrencyLabel currency={currency} />
                  <span className="currency-option-trailing">
                    {currencySymbol(currency, currency.code)}
                    {currency.code === value && <Check size={15} />}
                  </span>
                </button>
              </li>
            ))}
            {candidates.length === 0 && (
              <li className="currency-no-results" role="status">
                No matching supported currencies
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
