import { useState } from 'react'
import { useApi } from '../hooks/useApi'
import ProviderStatus from '../components/ProviderStatus'
import { RefreshCw, Plus, Trash2, Monitor } from 'lucide-react'

interface Provider {
  name: string
  type: string
  enabled: boolean
  status: string
  endpoint: string
  last_sync: string | null
}

interface RemoteNode {
  name: string
  host: string
  status: string
}

export default function SettingsPage() {
  const { data: providers, loading, refetch } = useApi<Provider[]>('/providers')
  const { data: remoteNodes, refetch: refetchNodes } = useApi<RemoteNode[]>('/remote-nodes')

  const [showAddNode, setShowAddNode] = useState(false)
  const [nodeName, setNodeName] = useState('')
  const [nodeHost, setNodeHost] = useState('')
  const [adding, setAdding] = useState(false)

  const addNode = async () => {
    if (!nodeName || !nodeHost) return
    setAdding(true)
    try {
      await fetch('/api/remote-nodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nodeName, host: nodeHost }),
      })
      setNodeName('')
      setNodeHost('')
      setShowAddNode(false)
      refetchNodes()
    } finally {
      setAdding(false)
    }
  }

  const removeNode = async (name: string) => {
    await fetch(`/api/remote-nodes/${encodeURIComponent(name)}`, { method: 'DELETE' })
    refetchNodes()
  }

  if (loading || !providers) {
    return <div className="flex items-center justify-center h-full text-gray-500">載入中...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">設定</h2>
        <button
          onClick={() => { refetch(); refetchNodes(); }}
          className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 rounded-lg text-sm text-gray-300 hover:bg-gray-700"
        >
          <RefreshCw size={14} />
          重新整理
        </button>
      </div>

      {/* Local Providers */}
      <div>
        <h3 className="text-sm font-medium text-gray-400 mb-3">本機資料來源</h3>
        <ProviderStatus providers={providers} />
      </div>

      {/* Remote Nodes */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-gray-400">遠端節點（其他電腦）</h3>
          <button
            onClick={() => setShowAddNode(!showAddNode)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 rounded-lg text-sm text-white hover:bg-blue-500"
          >
            <Plus size={14} />
            新增節點
          </button>
        </div>

        {showAddNode && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-3 space-y-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">節點名稱</label>
              <input
                value={nodeName}
                onChange={e => setNodeName(e.target.value)}
                placeholder="例如：工作室 Mac"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">主機位址</label>
              <input
                value={nodeHost}
                onChange={e => setNodeHost(e.target.value)}
                placeholder="例如：http://192.168.1.100:8787"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={addNode}
                disabled={adding || !nodeName || !nodeHost}
                className="px-4 py-2 bg-blue-600 rounded-lg text-sm text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {adding ? '新增中...' : '確認新增'}
              </button>
              <button
                onClick={() => setShowAddNode(false)}
                className="px-4 py-2 bg-gray-800 rounded-lg text-sm text-gray-300 hover:bg-gray-700"
              >
                取消
              </button>
            </div>
          </div>
        )}

        {remoteNodes && remoteNodes.length > 0 ? (
          <div className="space-y-2">
            {remoteNodes.map(node => (
              <div key={node.name} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Monitor className={node.status === 'connected' ? 'text-green-400' : 'text-red-400'} size={20} />
                  <div>
                    <p className="text-sm font-medium text-white">{node.name}</p>
                    <p className="text-xs text-gray-500">{node.host}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs px-2 py-1 rounded-full ${
                    node.status === 'connected' ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'
                  }`}>
                    {node.status === 'connected' ? '已連線' : '離線'}
                  </span>
                  <button onClick={() => removeNode(node.name)} className="text-gray-500 hover:text-red-400">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 text-center">
            <Monitor className="text-gray-600 mx-auto mb-2" size={32} />
            <p className="text-sm text-gray-500">尚未新增遠端節點</p>
            <p className="text-xs text-gray-600 mt-1">在其他電腦部署 Token Monitor 後，可在此新增以整合用量</p>
          </div>
        )}
      </div>

      {/* Future integrations */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-medium text-gray-400 mb-3">可用整合</h3>
        <div className="space-y-3">
          {[
            { name: 'Ollama', desc: '本地 LLM — 透過 Ollama API 取得用量', status: '即將推出' },
            { name: 'vLLM / LiteLLM', desc: 'OpenAI 相容 API 端點', status: '即將推出' },
            { name: 'OpenRouter', desc: '多模型 LLM 路由服務', status: '即將推出' },
          ].map(item => (
            <div key={item.name} className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm text-white">{item.name}</p>
                <p className="text-xs text-gray-500">{item.desc}</p>
              </div>
              <span className="text-xs px-2 py-1 bg-gray-800 text-gray-500 rounded-full">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* About */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-medium text-gray-400 mb-2">關於</h3>
        <p className="text-sm text-gray-500">
          Token 用量監測平台 v1.0 — 監測 Claude Code CLI 的 token 消耗量。
          資料來源為 ~/.claude/stats-cache.json，每 5 分鐘同步一次。
          支援跨機器整合，可在其他電腦部署後透過遠端節點功能彙總所有用量。
        </p>
      </div>
    </div>
  )
}
