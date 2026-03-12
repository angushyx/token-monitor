interface SessionItem {
  date: string
  session_count: number
  message_count: number
  tool_call_count: number
}

interface Props {
  items: SessionItem[]
}

export default function SessionTable({ items }: Props) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-800 text-gray-400">
            <th className="text-left p-4 font-medium">日期</th>
            <th className="text-right p-4 font-medium">對話數</th>
            <th className="text-right p-4 font-medium">訊息數</th>
            <th className="text-right p-4 font-medium">工具呼叫</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.date} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
              <td className="p-4 text-gray-300">{item.date}</td>
              <td className="p-4 text-right text-gray-300">{item.session_count}</td>
              <td className="p-4 text-right text-gray-300">{item.message_count}</td>
              <td className="p-4 text-right text-gray-300">{item.tool_call_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
