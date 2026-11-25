import { useState, type RefObject } from 'react'
import { ImageDown, Check, ClipboardCopy } from 'lucide-react'
import { copyElementAsImage, copyElementAsText } from '@/lib/copyImage'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/** 可复制的页面模块 */
export interface CopySection {
  /** 模块名称，如「统计卡片」 */
  label: string
  /** 模块 DOM ref */
  ref: RefObject<HTMLElement | null>
}

interface Props {
  /** 可选择的模块列表 */
  sections: CopySection[]
  /** 下载降级时的文件名前缀 */
  filename: string
}

/** 「复制图片」按钮：弹出模块选择框，每个模块可选「图片」或「文字」两种复制格式（PRD v1.5，v2.0 增加文字复制） */
export default function CopyImageButton({ sections, filename }: Props) {
  const [state, setState] = useState<'idle' | 'working' | 'done'>('idle')
  const [pickerOpen, setPickerOpen] = useState(false)

  const doCopyImage = async (section: CopySection) => {
    const el = section.ref.current
    if (!el || state === 'working') return
    setPickerOpen(false)
    setState('working')
    try {
      const result = await copyElementAsImage(el, `${filename}-${section.label}`)
      if (result === 'downloaded') {
        alert('当前环境不支持剪贴板复制，已改为下载 PNG 图片')
      }
      setState('done')
      setTimeout(() => setState('idle'), 1500)
    } catch (e) {
      alert(e instanceof Error ? e.message : '图片生成失败')
      setState('idle')
    }
  }

  const doCopyText = async (section: CopySection) => {
    const el = section.ref.current
    if (!el || state === 'working') return
    setPickerOpen(false)
    setState('working')
    try {
      await copyElementAsText(el)
      setState('done')
      setTimeout(() => setState('idle'), 1500)
    } catch (e) {
      alert(
        e instanceof Error && e.message === '没有可复制的文字内容'
          ? e.message
          : '当前环境不支持剪贴板复制文字',
      )
      setState('idle')
    }
  }

  const handleClick = () => {
    if (state === 'working') return
    if (sections.filter((s) => s.ref.current).length === 0) return
    setPickerOpen(true)
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={handleClick} disabled={state === 'working'}>
        {state === 'done' ? (
          <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
        ) : (
          <ImageDown className="mr-1.5 h-4 w-4" />
        )}
        {state === 'working' ? '生成中…' : state === 'done' ? '已复制' : '复制图片'}
      </Button>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>选择模块与复制格式</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {sections
              .filter((s) => s.ref.current)
              .map((s) => (
                <div
                  key={s.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">
                    {s.label}
                  </span>
                  <div className="flex shrink-0 gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => void doCopyImage(s)}>
                      <ImageDown className="mr-1 h-3.5 w-3.5" />
                      图片
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => void doCopyText(s)}>
                      <ClipboardCopy className="mr-1 h-3.5 w-3.5" />
                      文字
                    </Button>
                  </div>
                </div>
              ))}
          </div>
          <p className="text-xs text-slate-400">
            图片：生成 PNG 复制到剪贴板；文字：复制为可选中粘贴的纯文本（含表格内输入框的值）
          </p>
        </DialogContent>
      </Dialog>
    </>
  )
}
