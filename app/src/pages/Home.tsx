import { useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import {
  ClipboardList,
  FlaskConical,
  CheckCircle2,
  Table2,
  Percent,
  Coins,
  Package,
  ChevronRight,
  LayoutDashboard,
} from 'lucide-react'
import { useAppData } from '@/hooks/useAppData'
import { computeAll, fmtNumber, fmtPercent, marginRate } from '@/lib/calc'
import { Badge } from '@/components/ui/badge'
import CopyImageButton from '@/components/CopyImageButton'
import { cn } from '@/lib/utils'

interface StatCardProps {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  tone?: 'default' | 'amber' | 'green'
}

function StatCard({ icon: Icon, label, value, tone = 'default' }: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-lg',
            tone === 'amber' && 'bg-amber-100 text-amber-600',
            tone === 'green' && 'bg-emerald-100 text-emerald-600',
            tone === 'default' && 'bg-indigo-100 text-indigo-600',
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-sm text-slate-500">{label}</p>
      </div>
      <p className="mt-2 font-mono text-2xl font-bold text-slate-800">{value}</p>
    </div>
  )
}

export default function Home() {
  const { submissions, productData } = useAppData()
  const navigate = useNavigate()
  const statsRef = useRef<HTMLDivElement>(null)
  const recentRef = useRef<HTMLDivElement>(null)

  const stats = useMemo(() => {
    const testing = submissions.filter((s) => s.status === 'testing').length
    const normal = submissions.length - testing
    const rates = productData
      .map((p) => computeAll(p).marginRate)
      .filter((r): r is number => r !== null)
    const avgRate = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null
    const totalDaily = productData.reduce(
      (sum, p) => sum + (computeAll(p).dailySales ?? 0),
      0,
    )
    return {
      totalSubs: submissions.length,
      testing,
      normal,
      totalData: productData.length,
      avgRate,
      totalDaily,
    }
  }, [submissions, productData])

  const recentSubs = submissions.slice(0, 5)
  const recentData = productData.slice(0, 5)

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 whitespace-nowrap text-2xl font-bold text-slate-800">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25">
            <LayoutDashboard className="h-5 w-5" />
          </span>
          首页总览
        </h2>
        <CopyImageButton
          sections={[
            { label: '统计卡片', ref: statsRef },
            { label: '最近商品与数据速览', ref: recentRef },
          ]}
          filename="首页总览"
        />
      </div>

      {/* 6 张统计卡片（PRD §2.1） */}
      <div ref={statsRef} className="mt-5 grid grid-cols-2 gap-4 bg-slate-50 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={ClipboardList} label="商品总数" value={String(stats.totalSubs)} />
        <StatCard icon={FlaskConical} label="测试中" value={String(stats.testing)} tone="amber" />
        <StatCard icon={CheckCircle2} label="正常在售" value={String(stats.normal)} tone="green" />
        <StatCard icon={Table2} label="数据记录条数" value={String(stats.totalData)} />
        <StatCard
          icon={Percent}
          label="平均毛利率"
          value={stats.avgRate === null ? '—' : fmtPercent(stats.avgRate)}
        />
        <StatCard
          icon={Coins}
          label="日均销售额合计"
          value={`¥${fmtNumber(stats.totalDaily)}`}
        />
      </div>

      {/* 速览区块（PRD §3.2） */}
      <div ref={recentRef} className="mt-6 grid grid-cols-1 gap-4 bg-slate-50 xl:grid-cols-2">
        {/* 最近商品 */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h3 className="font-semibold text-slate-700">最近商品</h3>
            <button
              onClick={() => navigate('/submissions')}
              className="flex items-center text-sm text-slate-400 hover:text-slate-600"
            >
              查看全部
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {recentSubs.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">暂无商品记录</p>
          ) : (
            <ul>
              {recentSubs.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => navigate('/submissions')}
                    className="flex w-full items-center gap-3 border-b border-slate-50 px-5 py-3 text-left transition-colors last:border-0 hover:bg-slate-50"
                  >
                    {s.image ? (
                      <img
                        src={s.image}
                        alt={s.name}
                        className="h-10 w-10 shrink-0 rounded-lg border border-slate-100 object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                        <Package className="h-4 w-4 text-slate-300" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-700">
                        {s.name}
                      </span>
                      <span className="mt-0.5 block font-mono text-xs text-slate-400">
                        毛利率{' '}
                        {s.unitPrice == null
                          ? '—'
                          : fmtPercent(marginRate(s.costPrice, s.unitPrice))}
                        {'　'}提报于 {s.submitTime}
                      </span>
                    </span>
                    <Badge
                      className={cn(
                        'shrink-0 border-0',
                        s.status === 'testing'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700',
                      )}
                    >
                      {s.status === 'testing' ? '测试' : '正常'}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 数据速览 */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h3 className="font-semibold text-slate-700">数据速览</h3>
            <button
              onClick={() => navigate('/product-data')}
              className="flex items-center text-sm text-slate-400 hover:text-slate-600"
            >
              查看全部
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {recentData.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">暂无产品数据</p>
          ) : (
            <ul>
              {recentData.map((p) => {
                const c = computeAll(p)
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => navigate('/product-data')}
                      className="flex w-full items-center gap-3 border-b border-slate-50 px-5 py-3 text-left transition-colors last:border-0 hover:bg-slate-50"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">
                        {p.name}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-slate-400">
                        毛利率{' '}
                        <span className="text-sm font-semibold text-slate-600">
                          {fmtPercent(c.marginRate)}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-slate-400">
                        周转{' '}
                        <span className="text-sm font-semibold text-slate-600">
                          {c.turnover === null ? '—' : `${fmtNumber(c.turnover)} 天`}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
