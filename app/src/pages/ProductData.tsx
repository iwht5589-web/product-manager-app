import { useMemo, useRef, useState } from 'react'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Table2,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  LineChart as LineChartIcon,
  Layers,
} from 'lucide-react'
import type { ProductData } from '@/types'
import { useAppData } from '@/hooks/useAppData'
import { computeAll, fmtNumber, fmtPercent } from '@/lib/calc'
import ProductDataFormDialog, {
  type ProductDataFormValues,
} from '@/components/ProductDataFormDialog'
import ProductTrendDialog from '@/components/ProductTrendDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import CopyImageButton from '@/components/CopyImageButton'

type SortKey =
  | 'name'
  | 'startDate'
  | 'salesDays'
  | 'storeCount'
  | 'totalSales'
  | 'costPrice'
  | 'salePrice'
  | 'boxSpec'
  | 'dailySales'
  | 'marginRate'
  | 'marginAmount'
  | 'qsd'
  | 'turnover'

type SortDir = 'asc' | 'desc'

/** 排序取值：手动字段直取，计算字段实时算（PRD §2.3 v1.2） */
function sortValue(p: ProductData, key: SortKey): string | number {
  const c = computeAll(p)
  switch (key) {
    case 'name':
      return p.name
    case 'startDate':
      return p.startDate
    case 'salesDays':
      return c.salesDays ?? -Infinity
    case 'storeCount':
      return p.storeCount
    case 'totalSales':
      return p.totalSales
    case 'costPrice':
      return p.costPrice
    case 'salePrice':
      return p.salePrice
    case 'boxSpec':
      return p.boxSpec
    case 'dailySales':
      return c.dailySales ?? -Infinity
    case 'marginRate':
      return c.marginRate ?? -Infinity
    case 'marginAmount':
      return c.marginAmount ?? -Infinity
    case 'qsd':
      return c.qsd ?? -Infinity
    case 'turnover':
      return c.turnover ?? -Infinity
  }
}

const COLUMNS: { key: SortKey | null; label: string; computed?: boolean }[] = [
  { key: 'name', label: '产品名称' },
  { key: 'startDate', label: '时间段' },
  { key: 'salesDays', label: '销售天数', computed: true },
  { key: 'storeCount', label: '门店数量' },
  { key: null, label: '门店名称' },
  { key: 'totalSales', label: '销售额' },
  { key: 'costPrice', label: '进价' },
  { key: 'salePrice', label: '售价' },
  { key: 'boxSpec', label: '箱规' },
  { key: 'dailySales', label: '日均销售额', computed: true },
  { key: 'marginRate', label: '毛利率', computed: true },
  { key: 'marginAmount', label: '毛利额', computed: true },
  { key: 'qsd', label: 'QSD', computed: true },
  { key: 'turnover', label: '周转', computed: true },
  { key: null, label: '操作' },
]

function compare(a: string | number, b: string | number): number {
  return typeof a === 'string' || typeof b === 'string'
    ? String(a).localeCompare(String(b), 'zh')
    : a - b
}

export default function ProductData() {
  const { productData, addProductData, updateProductData, removeProductData } = useAppData()
  const [keyword, setKeyword] = useState('')
  const [grouped, setGrouped] = useState(true)
  const [sortKey, setSortKey] = useState<SortKey | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ProductData | null>(null)
  const [deleting, setDeleting] = useState<ProductData | null>(null)
  const [trendTarget, setTrendTarget] = useState<{ name: string; storeName: string } | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return productData.filter((p) => !kw || p.name.toLowerCase().includes(kw))
  }, [productData, keyword])

  /** 分组视图：按产品名称 + 门店名称分组，组内按开始时间升序（PRD v1.5） */
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; storeName: string; records: ProductData[] }>()
    for (const p of filtered) {
      const key = JSON.stringify([p.name, p.storeName])
      const g = map.get(key) ?? { name: p.name, storeName: p.storeName, records: [] }
      g.records.push(p)
      map.set(key, g)
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'zh'))
      .map(([key, g]) => ({
        key,
        name: g.name,
        storeName: g.storeName,
        records: [...g.records].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      }))
  }, [filtered])

  /** 平铺排序视图 */
  const flatList = useMemo(() => {
    if (!sortKey) return filtered
    return [...filtered].sort((a, b) => {
      const cmp = compare(sortValue(a, sortKey), sortValue(b, sortKey))
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [filtered, sortKey, sortDir])

  const toggleSort = (key: SortKey) => {
    setGrouped(false)
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const handleSubmit = (v: ProductDataFormValues) => {
    // 共享信息 + 1~4 个时间段，每个时间段生成一条记录（PRD v1.5）
    const base = {
      name: v.name.trim(),
      costPrice: Number(v.costPrice),
      salePrice: Number(v.salePrice),
      boxSpec: Number(v.boxSpec),
      storeName: v.storeName.trim(),
      storeCount: Number(v.storeCount),
    }
    if (editing) {
      const p = v.periods[0]
      updateProductData(editing.id, {
        ...base,
        startDate: p.startDate,
        endDate: p.endDate,
        totalSales: Number(p.totalSales),
      })
    } else {
      for (const p of v.periods) {
        addProductData({
          ...base,
          startDate: p.startDate,
          endDate: p.endDate,
          totalSales: Number(p.totalSales),
        })
      }
    }
  }

  const renderRow = (p: ProductData, showName: boolean) => {
    const c = computeAll(p)
    return (
      <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
        <td className="max-w-40 px-4 py-3">
          {showName && (
            <button
              type="button"
              onClick={() => setTrendTarget({ name: p.name, storeName: p.storeName })}
              title="查看阶段变化趋势"
              className="block w-full truncate text-left font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:text-slate-900 hover:decoration-slate-500"
            >
              {p.name}
            </button>
          )}
        </td>
        <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600">
          {p.startDate} ~ {p.endDate}
        </td>
        <td className="bg-slate-50 px-4 py-3 font-mono font-medium text-slate-700">
          {c.salesDays ?? '—'}
        </td>
        <td className="px-4 py-3 font-mono text-slate-600">{p.storeCount}</td>
        <td className="max-w-28 truncate px-4 py-3 text-slate-600">{p.storeName || '—'}</td>
        <td className="px-4 py-3 font-mono text-slate-600">{p.totalSales.toFixed(2)}</td>
        <td className="px-4 py-3 font-mono text-slate-600">{p.costPrice.toFixed(2)}</td>
        <td className="px-4 py-3 font-mono text-slate-600">{p.salePrice.toFixed(2)}</td>
        <td className="px-4 py-3 font-mono text-slate-600">{p.boxSpec}</td>
        <td className="bg-slate-50 px-4 py-3 font-mono font-medium text-slate-700">
          {fmtNumber(c.dailySales)}
        </td>
        <td className="bg-slate-50 px-4 py-3 font-mono font-medium text-slate-700">
          {fmtPercent(c.marginRate)}
        </td>
        <td className="bg-slate-50 px-4 py-3 font-mono font-medium text-slate-700">
          {fmtNumber(c.marginAmount)}
        </td>
        <td className="bg-slate-50 px-4 py-3 font-mono font-medium text-slate-700">
          {fmtNumber(c.qsd)}
        </td>
        <td className="bg-slate-50 px-4 py-3 font-mono font-medium text-slate-700">
          {fmtNumber(c.turnover)}
        </td>
        <td className="whitespace-nowrap px-4 py-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(p)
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
            onClick={() => setDeleting(p)}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            删除
          </Button>
        </td>
      </tr>
    )
  }

  const renderHeader = () => (
    <thead>
      <tr className="border-b border-slate-200 text-left">
        {COLUMNS.map((col, i) => (
          <th
            key={i}
            className={cn(
              'whitespace-nowrap px-4 py-3 font-medium text-slate-500',
              col.computed && 'bg-slate-100',
            )}
          >
            {col.key ? (
              <button
                type="button"
                onClick={() => toggleSort(col.key!)}
                className="inline-flex items-center gap-1 hover:text-slate-800"
              >
                {col.label}
                {sortKey === col.key && !grouped ? (
                  sortDir === 'asc' ? (
                    <ArrowUp className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDown className="h-3.5 w-3.5" />
                  )
                ) : (
                  <ChevronsUpDown className="h-3.5 w-3.5 text-slate-300" />
                )}
              </button>
            ) : (
              col.label
            )}
          </th>
        ))}
      </tr>
    </thead>
  )

  return (
    <div>
      {/* 顶部：标题 + 新增按钮 */}
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 whitespace-nowrap text-2xl font-bold text-slate-800">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25">
            <Table2 className="h-5 w-5" />
          </span>
          产品数据
        </h2>
        <div className="flex items-center gap-2">
          <CopyImageButton
            sections={[{ label: '数据表格', ref: contentRef }]}
            filename="产品数据"
          />
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            新增记录
          </Button>
        </div>
      </div>

      {/* 搜索 + 视图切换 */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="w-64 bg-white pl-9"
            placeholder="搜索产品名称"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <Button
          variant={grouped ? 'default' : 'outline'}
          size="sm"
          onClick={() => setGrouped((g) => !g)}
          title="同一产品的各时间段记录排在一起"
        >
          <Layers className="mr-1.5 h-4 w-4" />
          按产品分组
        </Button>
        <span className="text-sm text-slate-400">共 {filtered.length} 条</span>
        <span className="text-xs text-slate-400">点击产品名称可查看阶段变化趋势</span>
      </div>

      {/* 表格 */}
      {filtered.length === 0 ? (
        <div className="mt-16 flex flex-col items-center justify-center text-center">
          <Table2 className="h-12 w-12 text-slate-300" />
          <p className="mt-4 text-slate-500">
            {productData.length === 0
              ? '还没有产品数据，点击右上角「新增记录」开始'
              : '没有符合条件的记录'}
          </p>
        </div>
      ) : (
        <div
          ref={contentRef}
          className="mt-5 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <table className="w-full min-w-[1360px] text-sm">
            {renderHeader()}
            {grouped ? (
              groups.map(({ key, name, storeName, records }) => (
                <tbody key={key}>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    <td colSpan={COLUMNS.length} className="px-4 py-2">
                      <button
                        type="button"
                        onClick={() => setTrendTarget({ name, storeName })}
                        className="inline-flex items-center gap-2 font-semibold text-slate-700 hover:text-slate-900"
                      >
                        <LineChartIcon className="h-4 w-4 text-slate-400" />
                        {name}
                        {storeName && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-normal text-emerald-700">
                            {storeName}
                          </span>
                        )}
                        <span className="text-xs font-normal text-slate-400">
                          （{records.length} 个时间段，点击查看趋势）
                        </span>
                      </button>
                    </td>
                  </tr>
                  {records.map((p) => renderRow(p, false))}
                </tbody>
              ))
            ) : (
              <tbody>{flatList.map((p) => renderRow(p, true))}</tbody>
            )}
          </table>
        </div>
      )}

      {/* 新增 / 编辑对话框 */}
      <ProductDataFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        onSubmit={handleSubmit}
      />

      {/* 阶段变化趋势图 */}
      <ProductTrendDialog
        productName={trendTarget?.name ?? null}
        storeName={trendTarget?.storeName}
        records={productData}
        onOpenChange={(open) => !open && setTrendTarget(null)}
      />

      {/* 删除二次确认 */}
      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除「{deleting?.name}」的这条数据吗？此操作不可恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                if (deleting) removeProductData(deleting.id)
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
