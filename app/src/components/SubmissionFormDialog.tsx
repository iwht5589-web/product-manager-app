import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import type { Submission, SubmissionStatus } from '@/types'
import { useAppData } from '@/hooks/useAppData'
import { fileToCompressedBase64 } from '@/lib/image'
import { marginRate, fmtPercent } from '@/lib/calc'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export interface SubmissionFormValues {
  name: string
  category: string
  costPrice: string
  salePrice: string
  quantity: string
  boxSpec: string
  unitPrice: string
  supplier: string
  image: string
  submitTime: string
  status: SubmissionStatus
}

function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function fromSubmission(s: Submission): SubmissionFormValues {
  return {
    name: s.name,
    category: s.category,
    costPrice: String(s.costPrice),
    salePrice: String(s.salePrice),
    quantity: s.quantity === null || s.quantity === undefined ? '' : String(s.quantity),
    boxSpec: s.boxSpec === null || s.boxSpec === undefined ? '' : String(s.boxSpec),
    unitPrice: s.unitPrice === undefined || s.unitPrice === null ? '' : String(s.unitPrice),
    supplier: s.supplier,
    image: s.image,
    submitTime: s.submitTime,
    status: s.status,
  }
}

const EMPTY: SubmissionFormValues = {
  name: '',
  category: '',
  costPrice: '',
  salePrice: '',
  quantity: '',
  boxSpec: '',
  unitPrice: '',
  supplier: '',
  image: '',
  submitTime: '',
  status: 'testing',
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 传入则为编辑，否则为新增 */
  initial?: Submission | null
  onSubmit: (values: SubmissionFormValues) => void
}

export default function SubmissionFormDialog({ open, onOpenChange, initial, onSubmit }: Props) {
  const { submissions } = useAppData()
  const [form, setForm] = useState<SubmissionFormValues>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setErrors({})
      setForm(initial ? fromSubmission(initial) : { ...EMPTY, submitTime: today() })
    }
  }, [open, initial])

  const set = <K extends keyof SubmissionFormValues>(key: K, value: SubmissionFormValues[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  /** 已有品类列表（datalist 下拉，可输入新品类） */
  const categories = useMemo(
    () => [...new Set(submissions.map((s) => s.category).filter(Boolean))],
    [submissions],
  )

  /** 历史品类单价：该品类下已有商品的单价记录（PRD v1.4） */
  const categoryHistory = useMemo(() => {
    if (!form.category.trim()) return []
    return submissions
      .filter((s) => s.category === form.category.trim() && s.id !== initial?.id)
      .slice(0, 5)
  }, [submissions, form.category, initial?.id])

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = '请输入产品名称'

    const costPrice = Number(form.costPrice)
    if (form.costPrice.trim() === '' || !Number.isFinite(costPrice)) {
      e.costPrice = '请输入有效进价'
    } else if (costPrice < 0) {
      e.costPrice = '进价不能为负数'
    }

    const salePrice = Number(form.salePrice)
    if (form.salePrice.trim() === '' || !Number.isFinite(salePrice)) {
      e.salePrice = '请输入有效售价'
    } else if (salePrice < 0) {
      e.salePrice = '售价不能为负数'
    }

    const quantity = Number(form.quantity)
    if (form.quantity.trim() === '' || !Number.isFinite(quantity)) {
      e.quantity = '请输入有效购买数量'
    } else if (!Number.isInteger(quantity) || quantity <= 0) {
      e.quantity = '购买数量必须为大于 0 的整数'
    }

    if (form.boxSpec.trim() !== '' && (!Number.isFinite(Number(form.boxSpec)) || Number(form.boxSpec) <= 0))
      e.boxSpec = '箱规需为正数，可留空'

    const unitPrice = Number(form.unitPrice)
    if (form.unitPrice.trim() === '' || !Number.isFinite(unitPrice)) {
      e.unitPrice = '请输入有效单价'
    } else if (unitPrice < 0) {
      e.unitPrice = '单价不能为负数'
    }

    setErrors(e)
    return Object.keys(e).length === 0
  }

  // 毛利率实时预览：(单价 − 进价) ÷ 单价
  const marginPreview =
    form.costPrice.trim() !== '' &&
    form.unitPrice.trim() !== '' &&
    Number.isFinite(Number(form.costPrice)) &&
    Number.isFinite(Number(form.unitPrice))
      ? marginRate(Number(form.costPrice), Number(form.unitPrice))
      : null

  const handleImage = async (file: File | undefined) => {
    if (!file) return
    try {
      set('image', await fileToCompressedBase64(file))
    } catch (err) {
      alert(err instanceof Error ? err.message : '图片处理失败')
    }
  }

  const handleSubmit = () => {
    if (!validate()) return
    onSubmit(form)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? '编辑商品' : '新增商品'}</DialogTitle>
        </DialogHeader>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
          {/* 图片上传 + 即时预览 */}
          <div>
            <Label>产品图片</Label>
            <div className="mt-1.5 flex items-center gap-3">
              {form.image ? (
                <div className="relative">
                  <img
                    src={form.image}
                    alt="产品图片"
                    className="h-20 w-20 rounded-lg border border-slate-200 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => set('image', '')}
                    className="absolute -right-2 -top-2 rounded-full bg-slate-700 p-0.5 text-white hover:bg-slate-900"
                    aria-label="移除图片"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-slate-400 hover:border-slate-400 hover:text-slate-600"
                >
                  <ImagePlus className="h-5 w-5" />
                  <span className="text-xs">上传图片</span>
                </button>
              )}
              {form.image && (
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                  更换图片
                </Button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handleImage(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sb-name">产品名称 *</Label>
              <Input
                id="sb-name"
                className="mt-1.5"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="请输入产品名称"
              />
              {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
            </div>
            <div>
              <Label htmlFor="sb-category">品类</Label>
              <Input
                id="sb-category"
                className="mt-1.5"
                list="category-options"
                value={form.category}
                onChange={(e) => set('category', e.target.value)}
                placeholder="选择或输入品类"
              />
              <datalist id="category-options">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          {/* 历史品类单价参考 */}
          {categoryHistory.length > 0 && (
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-xs font-medium text-slate-400">
                「{form.category.trim()}」历史品类单价
              </p>
              <ul className="mt-1 space-y-0.5 font-mono text-xs text-slate-600">
                {categoryHistory.map((s) => (
                  <li key={s.id}>
                    {s.name}：单价 ¥{s.unitPrice.toFixed(2)}（毛利率{' '}
                    {fmtPercent(marginRate(s.costPrice, s.unitPrice))}）
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sb-cost">进价 *</Label>
              <Input
                id="sb-cost"
                className="mt-1.5"
                type="number"
                min="0"
                step="0.01"
                value={form.costPrice}
                onChange={(e) => set('costPrice', e.target.value)}
                placeholder="0.00"
              />
              {errors.costPrice && <p className="mt-1 text-xs text-red-500">{errors.costPrice}</p>}
            </div>
            <div>
              <Label htmlFor="sb-unit">单价 *</Label>
              <Input
                id="sb-unit"
                className="mt-1.5"
                type="number"
                min="0"
                step="0.01"
                value={form.unitPrice}
                onChange={(e) => set('unitPrice', e.target.value)}
                placeholder="0.00"
              />
              {errors.unitPrice && <p className="mt-1 text-xs text-red-500">{errors.unitPrice}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sb-sale">售价 *</Label>
              <Input
                id="sb-sale"
                className="mt-1.5"
                type="number"
                min="0"
                step="0.01"
                value={form.salePrice}
                onChange={(e) => set('salePrice', e.target.value)}
                placeholder="0.00"
              />
              {errors.salePrice && <p className="mt-1 text-xs text-red-500">{errors.salePrice}</p>}
            </div>
            <div>
              <Label htmlFor="sb-quantity">购买数量 *</Label>
              <Input
                id="sb-quantity"
                className="mt-1.5"
                type="number"
                min="0"
                step="1"
                value={form.quantity}
                onChange={(e) => set('quantity', e.target.value)}
                placeholder="0"
              />
              {errors.quantity && <p className="mt-1 text-xs text-red-500">{errors.quantity}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sb-boxspec">箱规（件/箱）</Label>
              <Input
                id="sb-boxspec"
                className="mt-1.5"
                type="number"
                min="0"
                step="1"
                value={form.boxSpec}
                onChange={(e) => set('boxSpec', e.target.value)}
                placeholder="选填，如 24"
              />
              {errors.boxSpec && <p className="mt-1 text-xs text-red-500">{errors.boxSpec}</p>}
            </div>
            <div>
              <Label>毛利率（自动）</Label>
              <div className="mt-1.5 flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-600">
                {marginPreview === null ? '—' : fmtPercent(marginPreview)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sb-supplier">供应商</Label>
              <Input
                id="sb-supplier"
                className="mt-1.5"
                value={form.supplier}
                onChange={(e) => set('supplier', e.target.value)}
                placeholder="供应商名称"
              />
            </div>
            <div>
              <Label htmlFor="sb-time">提报时间</Label>
              <Input
                id="sb-time"
                className="mt-1.5"
                type="date"
                value={form.submitTime}
                onChange={(e) => set('submitTime', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>最终状态</Label>
              <Select value={form.status} onValueChange={(v) => set('status', v as SubmissionStatus)}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="testing">测试</SelectItem>
                  <SelectItem value="normal">正常</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
