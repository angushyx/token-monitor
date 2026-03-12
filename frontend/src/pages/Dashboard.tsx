import { Zap, BarChart3, MessageSquare, Database } from 'lucide-react'
import { useApi, formatTokens } from '../hooks/useApi'
import RealtimeCard from '../components/RealtimeCard'
import TokenChart from '../components/TokenChart'
import CostPieChart from '../components/CostPieChart'
import HourlyHeatmap from '../components/HourlyHeatmap'

interface DashboardData {
  today_tokens: number
  today_cost: number
  today_sessions: number
  week_tokens: number
  week_cost: number
  month_tokens: number
  month_cost: number
  total_sessions: number
  total_messages: number
  active_models: number
  models: { model: string; cost_usd: number; total_tokens: number; input_tokens: number; output_tokens: number; cache_read_tokens: number; cache_creation_tokens: number }[]
  recent_daily: { date: string; total_tokens: number; message_count: number; session_count: number; cost_usd: number }[]
}

interface HourData {
  hour: number
  count: number
}

function calcCacheHitRate(models: DashboardData['models']): string {
  let totalCache = 0
  let totalAll = 0
  for (const m of models) {
    totalCache += m.cache_read_tokens
    totalAll += m.input_tokens + m.output_tokens + m.cache_read_tokens + m.cache_creation_tokens
  }
  if (totalAll === 0) return '0%'
  return `${((totalCache / totalAll) * 100).toFixed(1)}%`
}

function avgTokensPerMsg(models: DashboardData['models'], totalMessages: number): string {
  if (totalMessages === 0) return '0'
  const total = models.reduce((s, m) => s + m.input_tokens + m.output_tokens + m.cache_read_tokens + m.cache_creation_tokens, 0)
  return formatTokens(Math.round(total / totalMessages))
}

export default function Dashboard() {
  const { data, loading } = useApi<DashboardData>('/dashboard')
  const { data: hourly } = useApi<HourData[]>('/hourly')

  if (loading || !data) {
    return <div className="flex items-center justify-center h-full text-gray-500">載入中...</div>
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">總覽儀表板</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <RealtimeCard
          title="今日 Tokens"
          value={formatTokens(data.today_tokens)}
          subtitle={`${data.today_sessions} 個對話`}
          icon={<Zap size={24} />}
          color="blue"
        />
        <RealtimeCard
          title="本週用量"
          value={formatTokens(data.week_tokens)}
          subtitle={`本月：${formatTokens(data.month_tokens)}`}
          icon={<BarChart3 size={24} />}
          color="green"
        />
        <RealtimeCard
          title="Cache 命中率"
          value={calcCacheHitRate(data.models)}
          subtitle="越高越省 token"
          icon={<Database size={24} />}
          color="purple"
        />
        <RealtimeCard
          title="每訊息平均"
          value={avgTokensPerMsg(data.models, data.total_messages)}
          subtitle={`共 ${data.total_messages} 則訊息`}
          icon={<MessageSquare size={24} />}
          color="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <TokenChart />
        </div>
        <CostPieChart data={data.models} />
      </div>

      {hourly && <HourlyHeatmap data={hourly} />}
    </div>
  )
}
