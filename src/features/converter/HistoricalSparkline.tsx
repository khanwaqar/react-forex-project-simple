import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RateHistoryPoint } from '../../types/currency'
import { formatDate } from '../../utils/money/format'

export default function HistoricalSparkline({ points }: { points: RateHistoryPoint[] }) {
  const data = points.map((point) => ({ date: point.date, rate: Number(point.rate) }))
  return (
    <div
      className="history-chart"
      role="img"
      aria-label={`Historical chart showing ${points.length} actual dated USD to PKR reference observations`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="forexPulseHistoryFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0.015} />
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
            domain={['dataMin - 1', 'dataMax + 1']}
            tick={{ fill: 'var(--text-subtle)', fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value) => Number(value).toFixed(0)}
          />
          <Tooltip
            labelFormatter={(value) => formatDate(String(value))}
            formatter={(value) => [`${Number(value).toFixed(4)} PKR`, 'USD/PKR reference']}
            contentStyle={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              color: 'var(--text)',
            }}
          />
          <Area
            type="monotone"
            dataKey="rate"
            stroke="#10b981"
            strokeWidth={2.5}
            fill="url(#forexPulseHistoryFill)"
            activeDot={{ r: 4, strokeWidth: 2, fill: 'var(--surface)' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
