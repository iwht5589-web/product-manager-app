import { NavLink, Outlet } from 'react-router'
import { LayoutDashboard, ClipboardList, Table2, Store, HardDrive, Bot } from 'lucide-react'
import { cn } from '@/lib/utils'
import BackupPanel from '@/components/BackupPanel'

const NAV_ITEMS = [
  { to: '/', label: '首页总览', icon: LayoutDashboard, end: true },
  { to: '/submissions', label: '商品', icon: ClipboardList, end: false },
  { to: '/product-data', label: '产品数据', icon: Table2, end: false },
  { to: '/market-survey', label: '市调', icon: Store, end: false },
  { to: '/ai-assistant', label: 'AI 助理', icon: Bot, end: false },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* 左侧深色导航栏（PRD §3.1） */}
      <aside className="fixed inset-y-0 left-0 z-10 flex w-56 flex-col bg-slate-900 text-slate-100">
        <div className="flex items-center gap-3 border-b border-slate-700/60 px-4 py-5">
          <img src="/logo.svg" alt="logo" className="h-10 w-10 shrink-0 rounded-xl shadow-lg shadow-indigo-500/30" />
          <div className="min-w-0">
            <h1 className="whitespace-nowrap text-[15px] font-bold leading-tight">多乐囤商品部工作台</h1>
            <p className="mt-0.5 text-xs text-slate-400">产品经理专属工具</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2.5 border-t border-slate-700/60 px-3 py-4">
          <p className="flex items-center gap-2 px-2 text-xs text-slate-400">
            <HardDrive className="h-3.5 w-3.5" />
            数据保存在本机
          </p>
          <BackupPanel />
        </div>
      </aside>

      {/* 右侧内容区 */}
      <main className="ml-56 flex-1 p-6">
        <Outlet />
      </main>
    </div>
  )
}
