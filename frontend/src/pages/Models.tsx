import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import { useApi, formatTokens } from '../hooks/useApi'

interface ModelData {
  model: string
  display_name: string
  input_tokens: number
  output_tokens: number
  cache_read_tokens: number
  cache_creation_tokens: number
  total_tokens: number
  cost_usd: number
}

function cacheRate(m: ModelData): string {
  const total = m.input_tokens + m.output_tokens + m.cache_read_tokens + m.cache_creation_tokens
  if (total === 0) return '0%'
  return `${((m.cache_read_tokens / total) * 100).toFixed(1)}%`
}

export default function Models() {
  const { data, loading } = useApi<ModelData[]>('/models')

  if (loading || !data) {
    return <div className="flex items-center justify-center h-full text-gray-500">載入中...</div>
  }

  const chartData = data.map(d => ({
    name: d.display_name,
    '輸入': d.input_tokens,
    '輸出': d.output_tokens,
    '快取讀取': d.cache_read_tokens,
    '快取建立': d.cache_creation_tokens,
  }))

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">模型用量</h2>

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-medium text-gray-400 mb-4">各模型 Token 分佈</h3>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="name" stroke="#6b7280" fontSize={12} />
            <YAxis stroke="#6b7280" fontSize={12} tickFormatter={formatTokens} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
              formatter={(value: number) => formatTokens(value)}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="輸入" stackId="a" fill="#3b82f6" />
            <Bar dataKey="輸出" stackId="a" fill="#8b5cf6" />
            <Bar dataKey="快取讀取" stackId="a" fill="#10b981" />
            <Bar dataKey="快取建立" stackId="a" fill="#f59e0b" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-400">
              <th className="text-left p-4 font-medium">模型</th>
              <th className="text-right p-4 font-medium">輸入</th>
              <th className="text-right p-4 font-medium">輸出</th>
              <th className="text-right p-4 font-medium">快取讀取</th>
              <th className="text-right p-4 font-medium">快取建立</th>
              <th className="text-right p-4 font-medium">總計</th>
              <th className="text-right p-4 font-medium">Cache 率</th>
            </tr>
          </thead>
          <tbody>
            {data.map(m => (
              <tr key={m.model} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                <td className="p-4 text-white font-medium">{m.display_name}</td>
                <td className="p-4 text-right text-blue-400">{formatTokens(m.input_tokens)}</td>
                <td className="p-4 text-right text-purple-400">{formatTokens(m.output_tokens)}</td>
                <td className="p-4 text-right text-green-400">{formatTokens(m.cache_read_tokens)}</td>
                <td className="p-4 text-right text-amber-400">{formatTokens(m.cache_creation_tokens)}</td>
                <td className="p-4 text-right text-white font-medium">{formatTokens(m.total_tokens)}</td>
                <td className="p-4 text-right">
                  <span className={`px-2 py-0.5 rounded text-xs ${
                    parseFloat(cacheRate(m)) > 70 ? 'bg-green-900/50 text-green-400' :
                    parseFloat(cacheRate(m)) > 40 ? 'bg-amber-900/50 text-amber-400' :
                    'bg-red-900/50 text-red-400'
                  }`}>
                    {cacheRate(m)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
