import { useMemo } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import type { ProductData } from '@/types'
import { computeAll, fmtNumber, fmtPercent } from '@/lib/calc'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface Props {
  /** 产品名称，null 时关闭 */
  productName: string | null
  /** 门店名称；传入时只展示该门店的记录 */
  storeName?: string | null
  records: ProductData[]
  onOpenChange: (open: boolean) => void
}

/** 阶段变化趋势图：展示同一产品各时间段的日均销售额 / 毛利率 / 周转变化（PRD v1.2 Q2-B） */
export default function ProductTrendDialog({ productName, storeName, records, onOpenChange }: Props) {
  const data = useMemo(() => {
    if (!productName) return []
    return records
      .filter(
        (p) =>
          p.name === productName &&
          (storeName === undefined || storeName === null || p.storeName === storeName),
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .map((p) => {
        const c = computeAll(p)
        return {
          period: `${p.startDate.slice(5)} ~ ${p.endDate.slice(5)}`,
          dailySales: c.dailySales === null ? null : Number(c.dailySales.toFixed(2)),
          marginRate: c.marginRate === null ? null : Number((c.marginRate * 100).toFixed(1)),
          turnover: c.turnover === null ? null : Number(c.turnover.toFixed(2)),
          totalSales: p.totalSales,
          salesDays: c.salesDays,
          storeCount: p.storeCount,
        }
      })
  }, [productName, storeName, records])

  return (
    <Dialog open={!!productName} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            阶段变化趋势 ｜ {productName}
            {storeName ? ` ｜ ${storeName}` : ''}
          </DialogTitle>
        </DialogHeader>

        {data.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">暂无数据</p>
        ) : (
          <>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11 }}
                    stroke="#94a3b8"
                    tickFormatter={(v: number) => fmtNumber(v, 0)}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    stroke="#94a3b8"
                    tickFormatter={(v: number) => `${v}%`}
                  />
                  <Tooltip
                    formatter={((value: unknown, name: unknown) => {
                      const n = String(name)
                      if (value === null || value === undefined) return ['—', n]
                      const v = Number(value)
                      if (n === '毛利率') return [`${v}%`, n]
                      return [fmtNumber(v), n]
                    }) as never}
                    labelFormatter={(label) => `时间段：${label}`}
                  />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="dailySales"
                    name="日均销售额"
                    stroke="#0f172a"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    connectNulls
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="marginRate"
                    name="毛利率"
                    stroke="#059669"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    connectNulls
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="turnover"
                    name="周转"
                    stroke="#d97706"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    dot={{ r: 4 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* 各阶段明细 */}
            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-100">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-left text-slate-500">
                    <th className="px-3 py-2 font-medium">时间段</th>
                    <th className="px-3 py-2 font-medium">天数</th>
                    <th className="px-3 py-2 font-medium">门店</th>
                    <th className="px-3 py-2 font-medium">销售额</th>
                    <th className="px-3 py-2 font-medium">日均销售额</th>
                    <th className="px-3 py-2 font-medium">毛利率</th>
                    <th className="px-3 py-2 font-medium">周转</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-slate-600">
                  {data.map((d, i) => (
                    <tr key={i} className="border-t border-slate-50">
                      <td className="px-3 py-1.5">{d.period}</td>
                      <td className="px-3 py-1.5">{d.salesDays ?? '—'}</td>
                      <td className="px-3 py-1.5">{d.storeCount}</td>
                      <td className="px-3 py-1.5">{fmtNumber(d.totalSales)}</td>
                      <td className="px-3 py-1.5">{fmtNumber(d.dailySales)}</td>
                      <td className="px-3 py-1.5">
                        {d.marginRate === null ? '—' : fmtPercent(d.marginRate / 100)}
                      </td>
                      <td className="px-3 py-1.5">{fmtNumber(d.turnover)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
