import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

export default function TravelExpensesChart({
  data,
  currency,
}: {
  data: Array<{ name: string; value: number }>
  currency: string
}) {
  if (!data.length) return <div className="chart-empty">No actual expenses to chart yet.</div>
  const colors = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#e87171', '#14b8a6', '#64748b', '#c084fc']
  return (
    <div className="allocation-chart">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="86%"
            paddingAngle={3}
            stroke="none"
          >
            {data.map((item, index) => (
              <Cell key={item.name} fill={colors[index % colors.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => [
              `${Number(value).toLocaleString('en', { maximumFractionDigits: 2 })} ${currency}`,
              'Actual expense',
            ]}
            contentStyle={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              color: 'var(--text)',
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
