import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Pencil, Trash2, Store, Trophy, Search } from 'lucide-react'
import type { ChannelEntry, MarketSurvey } from '@/types'
import { useAppData } from '@/hooks/useAppData'
import { CHANNEL_GROUPS } from '@/lib/channels'
import { comparePrice, fmtNumber } from '@/lib/calc'
import SurveyFormDialog, { type SurveyFormValues } from '@/components/SurveyFormDialog'
import { Button } from '@/components/ui/button'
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
import { Input } from '@/components/ui/input'
import CopyImageButton from '@/components/CopyImageButton'

const EMPTY_ENTRY: ChannelEntry = { productName: '', price: null, weight: null }

function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** 渠道行内编辑单元格：失焦自动保存 */
function EditableCell({
  value,
  placeholder,
  numeric,
  onCommit,
  className,
}: {
  value: string
  placeholder: string
  numeric?: boolean
  onCommit: (v: string) => void
  className?: string
}) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return (
    <input
      className={cn(
        'w-full rounded border border-transparent bg-transparent px-2 py-1 text-sm outline-none transition-colors placeholder:text-slate-300 hover:border-slate-200 focus:border-slate-400 focus:bg-white',
        numeric && 'font-mono text-right',
        className,
      )}
      value={text}
      placeholder={placeholder}
      inputMode={numeric ? 'decimal' : undefined}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const next = text.trim()
        if (next === value) return
        if (numeric && next !== '') {
          const n = Number(next)
          if (!Number.isFinite(n) || n < 0) {
            setText(value)
            return
          }
        }
        onCommit(next)
      }}
    />
  )
}

function SurveyCard({
  survey,
  onEdit,
  onDelete,
}: {
  survey: MarketSurvey
  onEdit: () => void
  onDelete: () => void
}) {
  const { setChannelEntry } = useAppData()

  /** 各渠道对比价 + 最低值（PRD v1.3：对比价 = 渠道价 ÷ 渠道重量 × 市调商品重量） */
  const { prices, minPrice, minChannel } = useMemo(() => {
    const prices: Record<string, number | null> = {}
    let minPrice: number | null = null
    let minChannel = ''
    for (const g of CHANNEL_GROUPS) {
      for (const ch of g.channels) {
        const e = survey.entries[ch] ?? EMPTY_ENTRY
        const cp = comparePrice(e.price, e.weight, survey.specWeight)
        prices[ch] = cp
        if (cp !== null && (minPrice === null || cp < minPrice)) {
          minPrice = cp
          minChannel = ch
        }
      }
    }
    return { prices, minPrice, minChannel }
  }, [survey.entries, survey.specWeight])

  const commit = (channel: string, patch: Partial<ChannelEntry>) => {
    const cur = survey.entries[channel] ?? EMPTY_ENTRY
    setChannelEntry(survey.id, channel, { ...cur, ...patch })
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* 表头：市调商品名称、规格、价格（PRD v1.3） */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-100 px-5 py-4">
        <h3 className="text-base font-bold text-slate-800">{survey.name}</h3>
        <span className="font-mono text-sm text-slate-500">
          规格 <span className="font-semibold text-slate-700">{survey.specWeight}g</span>
        </span>
        <span className="font-mono text-sm text-slate-500">
          价格 <span className="font-semibold text-slate-700">¥{survey.price.toFixed(2)}</span>
        </span>
        {/* 最低售价：所有渠道对比价的最低值 */}
        {minPrice !== null && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 font-mono text-sm font-semibold text-amber-700">
            <Trophy className="h-3.5 w-3.5" />
            最低对比价 ¥{fmtNumber(minPrice)}（{minChannel}）
          </span>
        )}
        <span className="flex-1" />
        <span className="text-xs text-slate-400">{survey.createdAt}</span>
        <Button variant="ghost" size="sm" onClick={onEdit}>
          <Pencil className="mr-1 h-3.5 w-3.5" />
          编辑
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-red-500 hover:bg-red-50 hover:text-red-600"
          onClick={onDelete}
        >
          <Trash2 className="mr-1 h-3.5 w-3.5" />
          删除
        </Button>
      </div>

      {/* 渠道比价表 */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs text-slate-400">
              <th className="w-32 px-4 py-2 font-medium">渠道</th>
              <th className="px-4 py-2 font-medium">商品名称</th>
              <th className="w-28 px-4 py-2 text-right font-medium">价格</th>
              <th className="w-28 px-4 py-2 text-right font-medium">重量/g</th>
              <th className="w-32 bg-slate-50 px-4 py-2 text-right font-medium">直接对比价</th>
            </tr>
          </thead>
          <tbody>
            {CHANNEL_GROUPS.map((g) => (
              <GroupRows
                key={g.name}
                groupName={g.name}
                channels={g.channels}
                survey={survey}
                prices={prices}
                minPrice={minPrice}
                minChannel={minChannel}
                commit={commit}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function GroupRows({
  groupName,
  channels,
  survey,
  prices,
  minPrice,
  minChannel,
  commit,
}: {
  groupName: string
  channels: string[]
  survey: MarketSurvey
  prices: Record<string, number | null>
  minPrice: number | null
  minChannel: string
  commit: (channel: string, patch: Partial<ChannelEntry>) => void
}) {
  return (
    <>
      <tr className="bg-emerald-50/60">
        <td colSpan={5} className="px-4 py-1.5 text-xs font-semibold text-emerald-700">
          {groupName}
        </td>
      </tr>
      {channels.map((ch) => {
        const e = survey.entries[ch] ?? EMPTY_ENTRY
        const cp = prices[ch]
        const isMin = cp !== null && minPrice !== null && ch === minChannel
        return (
          <tr key={ch} className="border-b border-slate-50 last:border-0">
            <td className="px-4 py-1 text-slate-600">{ch}</td>
            <td className="px-2 py-1">
              <EditableCell
                value={e.productName}
                placeholder="/"
                onCommit={(v) => commit(ch, { productName: v })}
              />
            </td>
            <td className="px-2 py-1">
              <EditableCell
                numeric
                value={e.price === null ? '' : String(e.price)}
                placeholder="/"
                onCommit={(v) =>
                  commit(ch, { price: v === '' || !Number.isFinite(Number(v)) ? null : Number(v) })
                }
              />
            </td>
            <td className="px-2 py-1">
              <EditableCell
                numeric
                value={e.weight === null ? '' : String(e.weight)}
                placeholder="/"
                onCommit={(v) =>
                  commit(ch, { weight: v === '' || !Number.isFinite(Number(v)) ? null : Number(v) })
                }
              />
            </td>
            <td
              className={cn(
                'px-4 py-1 text-right font-mono font-semibold',
                isMin ? 'bg-amber-100 text-amber-700' : 'bg-slate-50 text-slate-700',
              )}
            >
              {cp === null ? '/' : fmtNumber(cp)}
            </td>
          </tr>
        )
      })}
    </>
  )
}

export default function MarketSurvey() {
  const { surveys, addSurvey, updateSurvey, removeSurvey } = useAppData()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<MarketSurvey | null>(null)
  const [deleting, setDeleting] = useState<MarketSurvey | null>(null)
  const [keyword, setKeyword] = useState('')
  const contentRef = useRef<HTMLDivElement>(null)

  /** 搜索：按市调商品名称过滤（PRD v1.4） */
  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return surveys.filter((s) => !kw || s.name.toLowerCase().includes(kw))
  }, [surveys, keyword])

  const handleSubmit = (v: SurveyFormValues) => {
    const data = {
      name: v.name.trim(),
      specWeight: Number(v.specWeight),
      price: Number(v.price),
    }
    if (editing) {
      updateSurvey(editing.id, data)
    } else {
      addSurvey({ ...data, createdAt: today() })
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 whitespace-nowrap text-2xl font-bold text-slate-800">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25">
            <Store className="h-5 w-5" />
          </span>
          市调
        </h2>
        <div className="flex items-center gap-2">
          <CopyImageButton
            sections={[{ label: '市调列表', ref: contentRef }]}
            filename="市调"
          />
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            新增市调商品
          </Button>
        </div>
      </div>

      {/* 搜索：按市调商品名称过滤（PRD v1.4） */}
      <div className="relative mt-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          className="pl-9"
          placeholder="搜索市调商品名称…"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      </div>

      {surveys.length === 0 ? (
        <div className="mt-16 flex flex-col items-center justify-center text-center">
          <Store className="h-12 w-12 text-slate-300" />
          <p className="mt-4 text-slate-500">还没有市调商品，点击右上角「新增市调商品」开始</p>
          <p className="mt-1 text-xs text-slate-400">
            渠道已预置：社区渠道 / 前置仓·社区团购 / 线上电商 / KA·LKA，直接填数即可
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-16 flex flex-col items-center justify-center text-center">
          <Search className="h-12 w-12 text-slate-300" />
          <p className="mt-4 text-slate-500">没有匹配「{keyword.trim()}」的市调商品</p>
        </div>
      ) : (
        <div ref={contentRef} className="mt-5 space-y-5 bg-slate-50 p-1">
          {filtered.map((s) => (
            <SurveyCard
              key={s.id}
              survey={s}
              onEdit={() => {
                setEditing(s)
                setDialogOpen(true)
              }}
              onDelete={() => setDeleting(s)}
            />
          ))}
        </div>
      )}

      <SurveyFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        onSubmit={handleSubmit}
      />

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除市调商品「{deleting?.name}」及其全部渠道数据吗？此操作不可恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                if (deleting) removeSurvey(deleting.id)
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
