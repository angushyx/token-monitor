import { useState } from 'react'
import { useApi } from '../hooks/useApi'
import SessionTable from '../components/SessionTable'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface SessionsResponse {
  items: { date: string; session_count: number; message_count: number; tool_call_count: number }[]
  total: number
  page: number
  per_page: number
}

export default function Sessions() {
  const [page, setPage] = useState(1)
  const { data, loading } = useApi<SessionsResponse>(`/sessions?page=${page}`, [page])

  if (loading || !data) {
    return <div className="flex items-center justify-center h-full text-gray-500">載入中...</div>
  }

  const totalPages = Math.ceil(data.total / data.per_page)

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">對話紀錄</h2>

      <SessionTable items={data.items} />

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          顯示第 {(page - 1) * data.per_page + 1}–{Math.min(page * data.per_page, data.total)} 筆，共 {data.total} 筆
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 bg-gray-800 rounded-lg text-sm text-gray-300 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="px-3 py-1.5 text-sm text-gray-400">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 bg-gray-800 rounded-lg text-sm text-gray-300 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
