import { useMemo, useRef, useState } from 'react'
import { Plus, Search, Pencil, Trash2, Package, ShoppingBag, ChartPie, ChevronDown, ChevronUp } from 'lucide-react'
import type { Submission, SubmissionStatus } from '@/types'
import { useAppData } from '@/hooks/useAppData'
import { marginRate, fmtPercent, fmtNumber } from '@/lib/calc'
import SubmissionFormDialog, {
  type SubmissionFormValues,
} from '@/components/SubmissionFormDialog'
import CopyImageButton from '@/components/CopyImageButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | SubmissionStatus

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'testing', label: '测试' },
  { key: 'normal', label: '正常' },
]

function StatusBadge({ status, onClick }: { status: SubmissionStatus; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="点击切换状态"
      className="cursor-pointer rounded-full transition-transform hover:scale-105"
    >
      <Badge
        className={cn(
          'border-0 px-3 py-1 text-xs',
          status === 'testing'
            ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
            : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200',
        )}
      >
        {status === 'testing' ? '测试' : '正常'}
      </Badge>
    </button>
  )
}

/** 品类汇总分析（PRD v1.4 Q3）：商品数、平均单价、平均毛利率、单价区间 */
function CategorySummary({ submissions }: { submissions: Submission[] }) {
  const summary = useMemo(() => {
    const map = new Map<string, Submission[]>()
    for (const s of submissions) {
      const key = s.category || '未分类'
      const arr = map.get(key) ?? []
      arr.push(s)
      map.set(key, arr)
    }
    return [...map.entries()]
      .map(([category, items]) => {
        const units = items.map((s) => s.unitPrice).filter((v) => v != null)
        const rates = items
          .map((s) => (s.unitPrice == null ? null : marginRate(s.costPrice, s.unitPrice)))
          .filter((r): r is number => r !== null)
        return {
          category,
          count: items.length,
          avgUnit: units.length ? units.reduce((a, b) => a + b, 0) / units.length : null,
          avgMargin: rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null,
          minUnit: units.length ? Math.min(...units) : null,
          maxUnit: units.length ? Math.max(...units) : null,
        }
      })
      .sort((a, b) => b.count - a.count)
  }, [submissions])

  if (summary.length === 0) return null

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs text-slate-400">
            <th className="px-4 py-2.5 font-medium">品类</th>
            <th className="px-4 py-2.5 text-right font-medium">商品数</th>
            <th className="px-4 py-2.5 text-right font-medium">平均单价</th>
            <th className="px-4 py-2.5 text-right font-medium">单价区间</th>
            <th className="bg-slate-50 px-4 py-2.5 text-right font-medium">平均毛利率</th>
          </tr>
        </thead>
        <tbody>
          {summary.map((c) => (
            <tr key={c.category} className="border-b border-slate-50 last:border-0">
              <td className="px-4 py-2.5 font-medium text-slate-700">{c.category}</td>
              <td className="px-4 py-2.5 text-right font-mono text-slate-600">{c.count}</td>
              <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                {c.avgUnit === null ? '—' : `¥${fmtNumber(c.avgUnit)}`}
              </td>
              <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                {c.minUnit === null
                  ? '—'
                  : `¥${fmtNumber(c.minUnit)} ~ ¥${fmtNumber(c.maxUnit)}`}
              </td>
              <td className="bg-slate-50 px-4 py-2.5 text-right font-mono font-medium text-emerald-600">
                {fmtPercent(c.avgMargin)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Submissions() {
  const { submissions, addSubmission, updateSubmission, removeSubmission } = useAppData()
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [keyword, setKeyword] = useState('')
  const [showSummary, setShowSummary] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Submission | null>(null)
  const [deleting, setDeleting] = useState<Submission | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)

  const list = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return submissions.filter((s) => {
      if (filter !== 'all' && s.status !== filter) return false
      if (kw && !`${s.name} ${s.supplier} ${s.category}`.toLowerCase().includes(kw)) return false
      return true
    })
  }, [submissions, filter, keyword])

  const handleSubmit = (v: SubmissionFormValues) => {
    const data = {
      name: v.name.trim(),
      category: v.category.trim(),
      costPrice: Number(v.costPrice),
      salePrice: Number(v.salePrice),
      quantity: Number(v.quantity),
      boxSpec: v.boxSpec.trim() === '' ? null : Number(v.boxSpec),
      unitPrice: Number(v.unitPrice),
      supplier: v.supplier.trim(),
      image: v.image,
      submitTime: v.submitTime,
      status: v.status,
    }
    if (editing) {
      updateSubmission(editing.id, data)
    } else {
      addSubmission(data)
    }
  }

  return (
    <div>
      {/* 顶部：标题 + 操作按钮 */}
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 whitespace-nowrap text-2xl font-bold text-slate-800">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25">
            <ShoppingBag className="h-5 w-5" />
          </span>
          商品
        </h2>
        <div className="flex items-center gap-2">
          <CopyImageButton
            sections={[
              { label: '商品卡片列表', ref: listRef },
              { label: '品类汇总表', ref: summaryRef },
            ]}
            filename="商品"
          />
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            新增商品
          </Button>
        </div>
      </div>

      {/* 筛选 + 搜索 + 品类汇总开关 */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors',
                filter === f.key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="w-64 bg-white pl-9"
            placeholder="搜索名称 / 品类 / 供应商"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowSummary((v) => !v)}>
          <ChartPie className="mr-1.5 h-4 w-4" />
          品类汇总
          {showSummary ? (
            <ChevronUp className="ml-1 h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="ml-1 h-3.5 w-3.5" />
          )}
        </Button>
        <span className="text-sm text-slate-400">共 {list.length} 条</span>
      </div>

      {/* 品类汇总分析 */}
      {showSummary && (
        <div ref={summaryRef} className="mt-4 bg-slate-50">
          <CategorySummary submissions={submissions} />
        </div>
      )}

      {/* 卡片列表（复制图片目标区域） */}
      <div ref={listRef} className="bg-slate-50">
        {list.length === 0 ? (
          <div className="mt-16 flex flex-col items-center justify-center text-center">
            <ShoppingBag className="h-12 w-12 text-slate-300" />
            <p className="mt-4 text-slate-500">
              {submissions.length === 0
                ? '还没有商品，点击右上角「新增商品」开始'
                : '没有符合条件的商品'}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {list.map((s) => (
              <div
                key={s.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                {/* 产品图片：顶部通栏展示（完整显示不裁切） */}
                {s.image ? (
                  <div className="flex h-56 w-full items-center justify-center border-b border-slate-100 bg-slate-50 p-2">
                    <img
                      src={s.image}
                      alt={s.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-56 w-full items-center justify-center border-b border-slate-100 bg-slate-100">
                    <Package className="h-12 w-12 text-slate-300" />
                  </div>
                )}

                {/* 信息区 */}
                <div className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="min-w-0 flex-1 truncate text-base font-semibold text-slate-800">
                      {s.name}
                    </h3>
                    {s.category && (
                      <Badge variant="outline" className="shrink-0 text-slate-500">
                        {s.category}
                      </Badge>
                    )}
                    <StatusBadge
                      status={s.status}
                      onClick={() =>
                        updateSubmission(s.id, {
                          status: s.status === 'testing' ? 'normal' : 'testing',
                        })
                      }
                    />
                  </div>
                  <p className="mt-1.5 truncate text-sm text-slate-500">
                    供应商：{s.supplier || '—'}
                  </p>
                  <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-sm text-slate-600">
                    <span className="whitespace-nowrap">进价 ¥{s.costPrice.toFixed(2)}</span>
                    <span className="whitespace-nowrap">售价 ¥{s.salePrice.toFixed(2)}</span>
                    <span className="whitespace-nowrap">
                      数量 {s.quantity === null ? '—' : s.quantity}
                    </span>
                    <span className="whitespace-nowrap">
                      箱规 {s.boxSpec == null ? '—' : `${s.boxSpec} 件/箱`}
                    </span>
                    <span className="whitespace-nowrap">
                      单价 {s.unitPrice == null ? '—' : `¥${s.unitPrice.toFixed(2)}`}
                    </span>
                    <span className="whitespace-nowrap font-medium text-emerald-600">
                      毛利率{' '}
                      {s.unitPrice == null ? '—' : fmtPercent(marginRate(s.costPrice, s.unitPrice))}
                    </span>
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-xs text-slate-400">提报时间：{s.submitTime}</p>
                    <div className="flex shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="编辑"
                        onClick={() => {
                          setEditing(s)
                          setDialogOpen(true)
                        }}
                      >
                        <Pencil className="mr-1 h-3.5 w-3.5" />
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:bg-red-50 hover:text-red-600"
                        title="删除"
                        onClick={() => setDeleting(s)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        删除
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 新增 / 编辑对话框 */}
      <SubmissionFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        onSubmit={handleSubmit}
      />

      {/* 删除二次确认 */}
      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除商品「{deleting?.name}」吗？此操作不可恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                if (deleting) removeSubmission(deleting.id)
                setDeleting(null)
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
