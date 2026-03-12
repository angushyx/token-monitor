import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { LayoutDashboard, MessageSquare, Cpu, DollarSign, Settings } from 'lucide-react'
import Dashboard from './pages/Dashboard'
import Sessions from './pages/Sessions'
import Models from './pages/Models'
import Cost from './pages/Cost'
import SettingsPage from './pages/Settings'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: '總覽' },
  { to: '/sessions', icon: MessageSquare, label: '對話紀錄' },
  { to: '/models', icon: Cpu, label: '模型用量' },
  { to: '/cost', icon: DollarSign, label: '效率分析' },
  { to: '/settings', icon: Settings, label: '設定' },
]

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex h-screen">
        {/* Sidebar */}
        <nav className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col">
          <div className="p-4 border-b border-gray-800">
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <span className="text-2xl">📊</span> Token 監測台
            </h1>
          </div>
          <div className="flex-1 py-2">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-blue-600/20 text-blue-400 border-r-2 border-blue-400'
                      : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                  }`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </div>
          <div className="p-4 border-t border-gray-800 text-xs text-gray-500">
            Token 用量監測 v1.0
          </div>
        </nav>

        {/* Main content */}
        <main className="flex-1 overflow-auto bg-gray-950 p-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/sessions" element={<Sessions />} />
            <Route path="/models" element={<Models />} />
            <Route path="/cost" element={<Cost />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
