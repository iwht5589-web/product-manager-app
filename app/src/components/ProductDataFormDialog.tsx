import { useEffect, useState } from 'react'
import type { ProductData } from '@/types'
import { useAppData } from '@/hooks/useAppData'
import { computeAll, fmtNumber, fmtPercent } from '@/lib/calc'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** 单个时间段的表单值 */
export interface PeriodValues {
  startDate: string
  endDate: string
  totalSales: string
}

export interface ProductDataFormValues {
  name: string
  costPrice: string
  salePrice: string
  boxSpec: string
  storeCount: string
  storeName: string
  /** 1~4 个时间段（PRD v1.5：新增时一次可填 4 个时间段） */
  periods: PeriodValues[]
}

/** 最多支持的时间段数量 */
const MAX_PERIODS = 4

function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

const emptyPeriod = (): PeriodValues => ({ startDate: '', endDate: '', totalSales: '' })

interface SharedFields {
  name: string
  costPrice: string
  salePrice: string
  boxSpec: string
  storeCount: string
  storeName: string
}

const EMPTY_SHARED: SharedFields = {
  name: '',
  costPrice: '',
  salePrice: '',
  boxSpec: '',
  storeCount: '',
  storeName: '',
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial?: ProductData | null
  onSubmit: (values: ProductDataFormValues) => void
}

export default function ProductDataFormDialog({ open, onOpenChange, initial, onSubmit }: Props) {
  const { productData } = useAppData()
  const [shared, setShared] = useState<SharedFields>(EMPTY_SHARED)
  const [periods, setPeriods] = useState<PeriodValues[]>([emptyPeriod()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [autoFilled, setAutoFilled] = useState(false)

  useEffect(() => {
    if (open) {
      setErrors({})
      setAutoFilled(false)
      const t = today()
      if (initial) {
        setShared({
          name: initial.name,
          costPrice: String(initial.costPrice),
          salePrice: String(initial.salePrice),
          boxSpec: String(initial.boxSpec),
          storeCount: String(initial.storeCount),
          storeName: initial.storeName,
        })
        setPeriods([
          { startDate: initial.startDate, endDate: initial.endDate, totalSales: String(initial.totalSales) },
        ])
      } else {
        setShared(EMPTY_SHARED)
        setPeriods([{ startDate: t, endDate: t, totalSales: '' }])
      }
    }
  }, [open, initial])

  const setSharedField = (key: keyof SharedFields, value: string) => {
    setShared((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  const setPeriodField = (idx: number, key: keyof PeriodValues, value: string) => {
    setPeriods((ps) => ps.map((p, i) => (i === idx ? { ...p, [key]: value } : p)))
    setErrors((e) => ({ ...e, [`p${idx}`]: '' }))
  }

  /** 同名商品自动带出信息（PRD v1.4）：新增时名称失焦，匹配已有产品则带出最近一条的信息 */
  const handleNameBlur = () => {
    if (initial) return
    const name = shared.name.trim()
    if (!name) return
    const existing = productData
      .filter((p) => p.name === name)
      .sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
    if (!existing) return
    setShared((f) => ({
      ...f,
      costPrice: f.costPrice || String(existing.costPrice),
      salePrice: f.salePrice || String(existing.salePrice),
      boxSpec: f.boxSpec || String(existing.boxSpec),
      storeCount: f.storeCount || String(existing.storeCount),
      storeName: f.storeName || existing.storeName,
    }))
    setAutoFilled(true)
  }

  // 实时预览：基于第 1 个时间段
  const nums = {
    costPrice: Number(shared.costPrice),
    salePrice: Number(shared.salePrice),
    boxSpec: Number(shared.boxSpec),
    totalSales: Number(periods[0]?.totalSales),
    storeCount: Number(shared.storeCount),
  }
  const filled =
    shared.costPrice.trim() !== '' &&
    shared.salePrice.trim() !== '' &&
    shared.storeCount.trim() !== '' &&
    !!periods[0]?.startDate &&
    !!periods[0]?.endDate &&
    periods[0]?.totalSales.trim() !== ''
  const preview = filled
    ? computeAll({
        costPrice: nums.costPrice,
        salePrice: nums.salePrice,
        boxSpec: nums.boxSpec,
        startDate: periods[0].startDate,
        endDate: periods[0].endDate,
        totalSales: nums.totalSales,
        storeCount: nums.storeCount,
      })
    : null

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (!shared.name.trim()) e.name = '请输入产品名称'
    const numCheck = (
      key: keyof SharedFields,
      msg: string,
      opts: { min?: number; integer?: boolean; positive?: boolean } = {},
    ) => {
      const raw = shared[key].trim()
      const n = Number(raw)
      if (raw === '' || !Number.isFinite(n)) {
        e[key] = msg
        return
      }
      if (opts.positive && n <= 0) {
        e[key] = msg
        return
      }
      if (opts.min !== undefined && n < opts.min) {
        e[key] = msg
        return
      }
      if (opts.integer && !Number.isInteger(n)) e[key] = msg
    }
    numCheck('costPrice', '进价不能为负数', { min: 0 })
    numCheck('salePrice', '售价不能为负数', { min: 0 })
    numCheck('boxSpec', '箱规必须大于 0', { positive: true })
    numCheck('storeCount', '门店数量必须为大于 0 的整数', { min: 1, integer: true })

    periods.forEach((p, i) => {
      const anyFilled = p.startDate || p.endDate || p.totalSales.trim() !== ''
      if (i === 0 || anyFilled) {
        if (!p.startDate || !p.endDate || p.totalSales.trim() === '' || !Number.isFinite(Number(p.totalSales))) {
          e[`p${i}`] = '请完整填写该时间段（开始、结束、销售额）'
          return
        }
        if (Number(p.totalSales) < 0) {
          e[`p${i}`] = '销售额不能为负数'
          return
        }
        if (p.endDate < p.startDate) e[`p${i}`] = '结束时间不能早于开始时间'
      }
    })
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = () => {
    if (!validate()) return
    const filledPeriods = periods.filter(
      (p) => p.startDate && p.endDate && p.totalSales.trim() !== '',
    )
    onSubmit({ ...shared, periods: filledPeriods })
    onOpenChange(false)
  }

  const numField = (
    id: string,
    label: string,
    key: keyof SharedFields,
    placeholder = '0',
  ) => (
    <div>
      <Label htmlFor={id}>{label} *</Label>
      <Input
        id={id}
        className="mt-1.5"
        type="number"
        min="0"
        step="0.01"
        value={shared[key]}
        onChange={(e) => setSharedField(key, e.target.value)}
        placeholder={placeholder}
      />
      {errors[key] && <p className="mt-1 text-xs text-red-500">{errors[key]}</p>}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? '编辑记录' : '新增记录'}</DialogTitle>
        </DialogHeader>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
          <div>
            <Label htmlFor="pd-name">产品名称 *</Label>
            <Input
              id="pd-name"
              className="mt-1.5"
              list="product-name-options"
              value={shared.name}
              onChange={(e) => setSharedField('name', e.target.value)}
              onBlur={handleNameBlur}
              placeholder="输入已有名称可自动带出商品信息"
            />
            <datalist id="product-name-options">
              {[...new Set(productData.map((p) => p.name))].map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            {autoFilled && (
              <p className="mt-1 text-xs text-emerald-600">已自动带出该商品的进价/售价/箱规等信息</p>
            )}
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {numField('pd-cost', '进价', 'costPrice', '0.00')}
            {numField('pd-sale', '售价', 'salePrice', '0.00')}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {numField('pd-box', '箱规（件/箱）', 'boxSpec')}
            {numField('pd-stores', '门店数量', 'storeCount', '1')}
          </div>

          <div>
            <Label htmlFor="pd-storename">门店名称（选填）</Label>
            <Input
              id="pd-storename"
              className="mt-1.5"
              value={shared.storeName}
              onChange={(e) => setSharedField('storeName', e.target.value)}
              placeholder="如：XX店"
            />
          </div>

          {/* 时间段：新增时最多 4 个，编辑时只有 1 个（PRD v1.5） */}
          {periods.map((p, i) => (
            <div key={i} className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs font-semibold text-slate-500">
                时间段 {i + 1}
                {i > 0 && '（选填）'}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={`pd-start-${i}`}>开始时间 *</Label>
                  <Input
                    id={`pd-start-${i}`}
                    className="mt-1.5"
                    type="date"
                    value={p.startDate}
                    onChange={(e) => setPeriodField(i, 'startDate', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor={`pd-end-${i}`}>结束时间 *</Label>
                  <Input
                    id={`pd-end-${i}`}
                    className="mt-1.5"
                    type="date"
                    value={p.endDate}
                    onChange={(e) => setPeriodField(i, 'endDate', e.target.value)}
                  />
                </div>
              </div>
              <div className="mt-3">
                <Label htmlFor={`pd-total-${i}`}>销售额（该时间段总额） *</Label>
                <Input
                  id={`pd-total-${i}`}
                  className="mt-1.5"
                  type="number"
                  min="0"
                  step="0.01"
                  value={p.totalSales}
                  onChange={(e) => setPeriodField(i, 'totalSales', e.target.value)}
                  placeholder="0.00"
                />
              </div>
              {errors[`p${i}`] && <p className="mt-2 text-xs text-red-500">{errors[`p${i}`]}</p>}
            </div>
          ))}

          {!initial && periods.length < MAX_PERIODS && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setPeriods((ps) => [...ps, emptyPeriod()])}
            >
              + 添加时间段（{periods.length}/{MAX_PERIODS}）
            </Button>
          )}

          {/* 实时计算预览（基于时间段 1） */}
          <div className="rounded-lg bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-400">自动计算预览（时间段 1）</p>
            {preview ? (
              <div className="mt-2 grid grid-cols-3 gap-2 text-center font-mono">
                <div>
                  <p className="text-xs text-slate-400">销售天数</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {preview.salesDays === null ? '—' : `${preview.salesDays} 天`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">日均销售额</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {fmtNumber(preview.dailySales)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">毛利率</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {fmtPercent(preview.marginRate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">毛利额</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {fmtNumber(preview.marginAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">QSD</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {fmtNumber(preview.qsd)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">周转</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {fmtNumber(preview.turnover)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                填完整后实时显示计算结果（日均销售额 = 销售额 ÷ 销售天数 ÷ 门店数量）
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button onClick={handleSubmit}>{initial ? '保存修改' : '确认新增'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
