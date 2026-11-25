import { useEffect, useState } from 'react'
import type { MarketSurvey } from '@/types'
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

export interface SurveyFormValues {
  name: string
  specWeight: string
  price: string
}

const EMPTY: SurveyFormValues = { name: '', specWeight: '', price: '' }

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial?: MarketSurvey | null
  onSubmit: (values: SurveyFormValues) => void
}

/** 市调商品表头表单：名称、规格(重量/g)、价格（PRD v1.3） */
export default function SurveyFormDialog({ open, onOpenChange, initial, onSubmit }: Props) {
  const [form, setForm] = useState<SurveyFormValues>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      setErrors({})
      setForm(
        initial
          ? { name: initial.name, specWeight: String(initial.specWeight), price: String(initial.price) }
          : EMPTY,
      )
    }
  }, [open, initial])

  const set = (key: keyof SurveyFormValues, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  const handleSubmit = () => {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = '请输入市调商品名称'
    if (form.specWeight.trim() === '' || !Number.isFinite(Number(form.specWeight)) || Number(form.specWeight) <= 0)
      e.specWeight = '请输入有效规格（克）'
    const price = Number(form.price)
    if (form.price.trim() === '' || !Number.isFinite(price)) {
      e.price = '请输入有效价格'
    } else if (price < 0) {
      e.price = '价格不能为负数'
    }
    setErrors(e)
    if (Object.keys(e).length > 0) return
    onSubmit(form)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? '编辑市调商品' : '新增市调商品'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="sv-name">市调商品名称 *</Label>
            <Input
              id="sv-name"
              className="mt-1.5"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="如：南瓜子仁"
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sv-spec">规格（重量/g）*</Label>
              <Input
                id="sv-spec"
                className="mt-1.5"
                type="number"
                min="0"
                step="1"
                value={form.specWeight}
                onChange={(e) => set('specWeight', e.target.value)}
                placeholder="如：500"
              />
              {errors.specWeight && <p className="mt-1 text-xs text-red-500">{errors.specWeight}</p>}
              <p className="mt-1 text-xs text-slate-400">各渠道对比价统一折算成该重量的价格</p>
            </div>
            <div>
              <Label htmlFor="sv-price">价格 *</Label>
              <Input
                id="sv-price"
                className="mt-1.5"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => set('price', e.target.value)}
                placeholder="0.00"
              />
              {errors.price && <p className="mt-1 text-xs text-red-500">{errors.price}</p>}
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
