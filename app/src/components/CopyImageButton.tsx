import { useState, type RefObject } from 'react'
import { ImageDown, Check } from 'lucide-react'
import { copyElementAsImage } from '@/lib/copyImage'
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
  /** 可选择的模块列表；只有 1 个时点击直接复制 */
  sections: CopySection[]
  /** 下载降级时的文件名前缀 */
  filename: string
}

/** 「复制图片」按钮：弹出模块选择框，把选中的页面模块生成 PNG 复制到剪贴板（PRD v1.5） */
export default function CopyImageButton({ sections, filename }: Props) {
  const [state, setState] = useState<'idle' | 'working' | 'done'>('idle')
  const [pickerOpen, setPickerOpen] = useState(false)

  const doCopy = async (section: CopySection) => {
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

  const handleClick = () => {
    if (state === 'working') return
    const available = sections.filter((s) => s.ref.current)
    if (available.length === 0) return
    if (available.length === 1) {
      void doCopy(available[0])
    } else {
      setPickerOpen(true)
    }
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
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>选择要复制的模块</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {sections
              .filter((s) => s.ref.current)
              .map((s) => (
                <Button
                  key={s.label}
                  variant="outline"
                  className="justify-start"
                  onClick={() => void doCopy(s)}
                >
                  <ImageDown className="mr-2 h-4 w-4" />
                  {s.label}
                </Button>
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
