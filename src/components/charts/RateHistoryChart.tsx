import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatDate } from '../../utils/money/format'

export interface ChartSeries {
  date: string
  [key: string]: string | number | null
}

interface RateHistoryChartProps {
  data: ChartSeries[]
  lines: Array<{ key: string; label: string; color: string }>
  normalized?: boolean
}

export default function RateHistoryChart({ data, lines, normalized = false }: RateHistoryChartProps) {
  if (!data.length || !lines.length) return <div className="chart-empty">No dated observations to chart.</div>
  const chartMargin = { top: 14, right: 14, left: normalized ? -22 : -5, bottom: 2 }
  const singleLine = lines.length === 1 ? lines.at(0) : undefined
  const tooltip = (
    <Tooltip
      labelFormatter={(value) => formatDate(String(value))}
      formatter={(value, name) => [
        `${Number(value).toLocaleString('en', { maximumFractionDigits: 5 })}${normalized ? '' : ''}`,
        String(name),
      ]}
      contentStyle={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        color: 'var(--text)',
      }}
    />
  )
  return (
    <div
      className="rate-history-chart"
      role="img"
      aria-label={
        normalized
          ? 'Normalized currency performance chart, starting at 100'
          : 'Historical exchange rates based only on provider observations'
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        {singleLine ? (
          <AreaChart data={data} margin={chartMargin}>
            <defs>
              <linearGradient id="rateHistoryFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={singleLine.color} stopOpacity={0.2} />
                <stop offset="100%" stopColor={singleLine.color} stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="4 6" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(value) => formatDate(String(value), 'en', { month: 'short', day: 'numeric' })}
              tick={{ fill: 'var(--text-subtle)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              domain={normalized ? ['auto', 'auto'] : ['auto', 'auto']}
              tick={{ fill: 'var(--text-subtle)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={52}
              tickFormatter={(value) =>
                Number(value).toLocaleString('en', { maximumFractionDigits: normalized ? 0 : 2 })
              }
            />
            {tooltip}
            <Area
              type="linear"
              dataKey={singleLine.key}
              name={singleLine.label}
              stroke={singleLine.color}
              strokeWidth={2.5}
              fill="url(#rateHistoryFill)"
              connectNulls={false}
              activeDot={{ r: 4, strokeWidth: 2, fill: 'var(--surface)' }}
            />
          </AreaChart>
        ) : (
          <LineChart data={data} margin={chartMargin}>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="4 6" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(value) => formatDate(String(value), 'en', { month: 'short', day: 'numeric' })}
              tick={{ fill: 'var(--text-subtle)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              domain={normalized ? ['auto', 'auto'] : ['auto', 'auto']}
              tick={{ fill: 'var(--text-subtle)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={52}
              tickFormatter={(value) =>
                Number(value).toLocaleString('en', { maximumFractionDigits: normalized ? 0 : 2 })
              }
            />
            {tooltip}
            <Legend />
            {lines.map((line) => (
              <Line
                key={line.key}
                type="linear"
                dataKey={line.key}
                name={line.label}
                stroke={line.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                connectNulls={false}
              />
            ))}
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
