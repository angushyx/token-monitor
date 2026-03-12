interface HourData {
  hour: number
  count: number
}

interface Props {
  data: HourData[]
}

export default function HourlyHeatmap({ data }: Props) {
  const maxCount = Math.max(...data.map(d => d.count), 1)

  const getColor = (count: number) => {
    if (count === 0) return 'bg-gray-800'
    const intensity = count / maxCount
    if (intensity > 0.75) return 'bg-blue-500'
    if (intensity > 0.5) return 'bg-blue-600'
    if (intensity > 0.25) return 'bg-blue-700'
    return 'bg-blue-800'
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h3 className="text-sm font-medium text-gray-400 mb-4">每小時活動分佈</h3>
      <div className="grid grid-cols-12 gap-1.5">
        {data.map(d => (
          <div key={d.hour} className="flex flex-col items-center gap-1">
            <div
              className={`w-full aspect-square rounded ${getColor(d.count)} transition-colors`}
              title={`${d.hour}:00 — ${d.count} 次對話`}
            />
            <span className="text-[10px] text-gray-500">{d.hour}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-3 justify-end">
        <span className="text-[10px] text-gray-500">少</span>
        {['bg-gray-800', 'bg-blue-800', 'bg-blue-700', 'bg-blue-600', 'bg-blue-500'].map((c, i) => (
          <div key={i} className={`w-3 h-3 rounded ${c}`} />
        ))}
        <span className="text-[10px] text-gray-500">多</span>
      </div>
    </div>
  )
}
