import { useState, useEffect } from 'react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { formatTokens } from '../hooks/useApi'

type Granularity = 'hourly' | 'daily' | 'weekly' | 'monthly'

interface ChartData {
  date: string
  total_tokens: number
  message_count: number
  session_count: number
  cost_usd: number
}

const GRANULARITY_OPTIONS: { key: Granularity; label: string; range: string }[] = [
  { key: 'hourly', label: '每小時', range: '365d' },
  { key: 'daily', label: '每日', range: '90d' },
  { key: 'weekly', label: '每週', range: '365d' },
  { key: 'monthly', label: '每月', range: '365d' },
]

export default function TokenChart() {
  const [granularity, setGranularity] = useState<Granularity>('daily')
  const [data, setData] = useState<ChartData[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const opt = GRANULARITY_OPTIONS.find(o => o.key === granularity)!
    setLoading(true)
    fetch(`/api/daily?range=${opt.range}&granularity=${granularity}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [granularity])

  const formatted = data.map(d => ({
    ...d,
    label: granularity === 'hourly'
      ? d.date.slice(5)           // "MM-DD HH:00"
      : granularity === 'monthly'
        ? d.date                  // "YYYY-MM"
        : d.date.slice(5),       // "MM-DD" or "MM/DD"
  }))

  const title: Record<Granularity, string> = {
    hourly: '每小時 Token 用量（近 3 天）',
    daily: '每日 Token 用量',
    weekly: '每週 Token 用量',
    monthly: '每月 Token 用量',
  }

  const useBar = granularity === 'weekly' || granularity === 'monthly'

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-400">{title[granularity]}</h3>
        <div className="flex gap-1">
          {GRANULARITY_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => setGranularity(opt.key)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                granularity === opt.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-[300px] text-gray-500">載入中...</div>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          {useBar ? (
            <BarChart data={formatted}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="label" stroke="#6b7280" fontSize={11} />
              <YAxis stroke="#6b7280" fontSize={11} tickFormatter={formatTokens} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
                labelStyle={{ color: '#9ca3af' }}
                formatter={(value: number) => [formatTokens(value), 'Tokens']}
              />
              <Bar dataKey="total_tokens" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Tokens" />
            </BarChart>
          ) : (
            <AreaChart data={formatted}>
              <defs>
                <linearGradient id="tokenGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis
                dataKey="label"
                stroke="#6b7280"
                fontSize={11}
                interval={granularity === 'hourly' ? 5 : undefined}
              />
              <YAxis stroke="#6b7280" fontSize={11} tickFormatter={formatTokens} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
                labelStyle={{ color: '#9ca3af' }}
                formatter={(value: number) => [formatTokens(value), 'Tokens']}
              />
              <Area
                type="monotone"
                dataKey="total_tokens"
                stroke="#3b82f6"
                fill="url(#tokenGrad)"
                strokeWidth={2}
                name="Tokens"
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      )}
    </div>
  )
}
