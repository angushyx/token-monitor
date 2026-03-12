import { formatTokens, formatCost } from '../hooks/useApi'

interface Props {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ReactNode
  color?: string
}

export default function RealtimeCard({ title, value, subtitle, icon, color = 'blue' }: Props) {
  const colorMap: Record<string, string> = {
    blue: 'from-blue-600/20 to-blue-800/10 border-blue-700/50',
    green: 'from-green-600/20 to-green-800/10 border-green-700/50',
    purple: 'from-purple-600/20 to-purple-800/10 border-purple-700/50',
    amber: 'from-amber-600/20 to-amber-800/10 border-amber-700/50',
  }

  return (
    <div className={`bg-gradient-to-br ${colorMap[color] || colorMap.blue} border rounded-xl p-5`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm text-gray-400">{title}</p>
          <p className="text-2xl font-bold mt-1 text-white">{value}</p>
          {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
        </div>
        <div className="text-gray-500">{icon}</div>
      </div>
    </div>
  )
}
