import { z } from 'zod'

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid provider date')
const positiveRateSchema = z.union([z.number(), z.string()]).transform((value, context) => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    context.addIssue({ code: 'custom', message: 'Rate must be finite and greater than zero.' })
    return z.NEVER
  }
  return String(value)
})

export const rateRowSchema = z
  .object({
    date: dateSchema,
    base: z
      .string()
      .regex(/^[A-Za-z0-9]{3,8}$/)
      .transform((value) => value.toUpperCase()),
    quote: z
      .string()
      .regex(/^[A-Za-z0-9]{3,8}$/)
      .transform((value) => value.toUpperCase()),
    rate: positiveRateSchema,
  })
  .passthrough()

export const rateRowsSchema = z.array(rateRowSchema)

export const currencyRowSchema = z
  .object({
    iso_code: z
      .string()
      .regex(/^[A-Za-z0-9]{3,8}$/)
      .transform((value) => value.toUpperCase()),
    iso_numeric: z.string().nullable().optional(),
    name: z.string().min(1),
    symbol: z.string().nullable().optional(),
    type: z.enum(['currency', 'crypto', 'metal']).or(z.string()),
    start_date: dateSchema.nullable().optional(),
    end_date: dateSchema.nullable().optional(),
    providers: z.array(z.string()).optional(),
  })
  .passthrough()

export const currenciesSchema = z.array(currencyRowSchema)

export type RateRow = z.infer<typeof rateRowSchema>
export type CurrencyRow = z.infer<typeof currencyRowSchema>
