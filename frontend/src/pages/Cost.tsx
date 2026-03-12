import { useState } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, AreaChart, Area, BarChart, Bar,
} from 'recharts'
import { useApi, formatTokens } from '../hooks/useApi'

interface DailyEntry {
  date: string
  total_tokens: number
  output_tokens: number
  message_count: number
  session_count: number
  tool_call_count: number
  cost_usd: number
  models: Record<string, number>
}

export default function Cost() {
  const [range, setRange] = useState('90d')
  const { data, loading } = useApi<DailyEntry[]>(`/daily?range=${range}&granularity=daily`, [range])

  if (loading || !data) {
    return <div className="flex items-center justify-center h-full text-gray-500">載入中...</div>
  }

  // Tokens per message trend
  const efficiencyData = data
    .filter(d => d.message_count > 0)
    .map(d => ({
      date: d.date.slice(5),
      tokens_per_msg: Math.round(d.total_tokens / d.message_count),
      total_tokens: d.total_tokens,
      messages: d.message_count,
      sessions: d.session_count,
    }))

  // Model distribution per day
  const allModels = [...new Set(data.flatMap(d => Object.keys(d.models || {})))]
  const modelColors = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899']

  const modelTrendData = data.map(d => {
    const short: Record<string, number> = {}
    for (const [model, tokens] of Object.entries(d.models || {})) {
      const name = model.replace('claude-', '').replace(/-\d{8}$/, '')
      short[name] = tokens
    }
    return { date: d.date.slice(5), ...short }
  })
  const shortModelNames = [...new Set(data.flatMap(d =>
    Object.keys(d.models || {}).map(m => m.replace('claude-', '').replace(/-\d{8}$/, ''))
  ))]

  const totalTokens = data.reduce((s, d) => s + d.total_tokens, 0)
  const totalMsgs = data.reduce((s, d) => s + d.message_count, 0)
  const avgPerMsg = totalMsgs > 0 ? Math.round(totalTokens / totalMsgs) : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">效率分析</h2>
        <div className="flex gap-2">
          {[
            { key: '7d', label: '7 天' },
            { key: '30d', label: '30 天' },
            { key: '90d', label: '90 天' },
            { key: '365d', label: '全部' },
          ].map(r => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`px-3 py-1.5 rounded-lg text-sm ${
                range === r.key ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-blue-600/20 to-blue-800/10 border border-blue-700/50 rounded-xl p-5">
          <p className="text-sm text-gray-400">總 Token 用量</p>
          <p className="text-2xl font-bold text-white mt-1">{formatTokens(totalTokens)}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-600/20 to-purple-800/10 border border-purple-700/50 rounded-xl p-5">
          <p className="text-sm text-gray-400">每訊息平均 Tokens</p>
          <p className="text-2xl font-bold text-white mt-1">{formatTokens(avgPerMsg)}</p>
          <p className="text-xs text-gray-500 mt-1">越低越省</p>
        </div>
        <div className="bg-gradient-to-br from-green-600/20 to-green-800/10 border border-green-700/50 rounded-xl p-5">
          <p className="text-sm text-gray-400">總訊息數</p>
          <p className="text-2xl font-bold text-white mt-1">{totalMsgs.toLocaleString()}</p>
        </div>
      </div>

      {/* Tokens per message trend */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-medium text-gray-400 mb-4">每訊息 Token 趨勢（越低 = prompt 越精簡）</h3>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={efficiencyData}>
            <defs>
              <linearGradient id="effGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={12} />
            <YAxis stroke="#6b7280" fontSize={12} tickFormatter={formatTokens} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
              formatter={(value: number, name: string) => {
                if (name === 'tokens_per_msg') return [formatTokens(value), '每訊息 Tokens']
                return [value, name]
              }}
            />
            <Area type="monotone" dataKey="tokens_per_msg" stroke="#8b5cf6" fill="url(#effGrad)" strokeWidth={2} name="tokens_per_msg" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Model usage distribution trend */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-medium text-gray-400 mb-4">每日模型使用分佈</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={modelTrendData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={12} />
            <YAxis stroke="#6b7280" fontSize={12} tickFormatter={formatTokens} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
              formatter={(value: number) => formatTokens(value)}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            {shortModelNames.map((model, i) => (
              <Bar key={model} dataKey={model} stackId="a" fill={modelColors[i % modelColors.length]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
