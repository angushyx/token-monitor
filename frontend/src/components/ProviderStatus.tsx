import { CheckCircle, XCircle } from 'lucide-react'

interface Provider {
  name: string
  type: string
  enabled: boolean
  status: string
  endpoint: string
  last_sync: string | null
}

interface Props {
  providers: Provider[]
}

export default function ProviderStatus({ providers }: Props) {
  return (
    <div className="space-y-3">
      {providers.map(p => (
        <div key={p.name} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {p.status === 'connected' ? (
              <CheckCircle className="text-green-400" size={20} />
            ) : (
              <XCircle className="text-red-400" size={20} />
            )}
            <div>
              <p className="text-sm font-medium text-white">{p.name}</p>
              <p className="text-xs text-gray-500">{p.endpoint}</p>
            </div>
          </div>
          <div className="text-right">
            <span className={`text-xs px-2 py-1 rounded-full ${
              p.status === 'connected' ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'
            }`}>
              {p.status === 'connected' ? '已連線' : '離線'}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
