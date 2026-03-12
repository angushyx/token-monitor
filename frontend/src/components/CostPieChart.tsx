import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'
import { formatTokens } from '../hooks/useApi'

interface ModelData {
  model: string
  input_tokens: number
  output_tokens: number
  cache_read_tokens: number
  cache_creation_tokens: number
  total_tokens: number
}

interface Props {
  data: ModelData[]
}

const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899']

export default function CostPieChart({ data }: Props) {
  const totalAll = data.reduce((s, d) => s + (d.total_tokens || 0), 0)
  const totalCacheRead = data.reduce((s, d) => s + (d.cache_read_tokens || 0), 0)
  const totalOutput = data.reduce((s, d) => s + (d.output_tokens || 0), 0)
  const totalInput = data.reduce((s, d) => s + (d.input_tokens || 0), 0)
  const totalCacheCreate = data.reduce((s, d) => s + (d.cache_creation_tokens || 0), 0)

  const breakdown = [
    { name: 'Cache 讀取', value: totalCacheRead },
    { name: 'Cache 建立', value: totalCacheCreate },
    { name: '輸出', value: totalOutput },
    { name: '輸入', value: totalInput },
  ].filter(d => d.value > 0)

  if (breakdown.length === 0) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-medium text-gray-400 mb-4">Token 組成分佈</h3>
        <div className="flex items-center justify-center h-[250px] text-gray-500">
          暫無資料
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h3 className="text-sm font-medium text-gray-400 mb-4">Token 組成分佈</h3>
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie
            data={breakdown}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={90}
            paddingAngle={3}
            dataKey="value"
          >
            {breakdown.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
            formatter={(value: number) => {
              const pct = totalAll > 0 ? ((value / totalAll) * 100).toFixed(1) : '0'
              return [`${formatTokens(value)} (${pct}%)`, '']
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px' }}
            formatter={(value: string) => <span className="text-gray-300">{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
