/** 数据备份：导出为文件 / 从文件导入（合并或覆盖），侧边栏底部入口 */

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, Upload } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAppData } from '@/hooks/useAppData'
import {
  countRecords,
  downloadBackup,
  parseBackup,
  type BackupPayload,
} from '@/lib/backup'

const btnClass =
  'flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-2 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 hover:text-white'

export default function BackupPanel() {
  const { submissions, productData, surveys, importData } = useAppData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ payload: BackupPayload; fileName: string } | null>(null)

  const handleExport = () => {
    if (countRecords({ submissions, productData, surveys }) === 0) {
      toast.error('当前没有可导出的数据')
      return
    }
    const fileName = downloadBackup({ submissions, productData, surveys })
    toast.success(`已导出：${fileName}`)
  }

  const handleFile = async (file: File) => {
    try {
      const text = await file.text()
      const payload = parseBackup(text)
      setPending({ payload, fileName: file.name })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '备份文件读取失败')
    }
  }

  const runImport = (mode: 'merge' | 'overwrite') => {
    if (!pending) return
    const result = importData(pending.payload, mode)
    setPending(null)
    if (mode === 'overwrite') {
      toast.success(`已用备份覆盖本机数据，共 ${result.added} 条`)
    } else if (result.added === 0) {
      toast.warning('没有新记录：文件里的数据本机都已存在')
    } else {
      toast.success(`已合并：新增 ${result.added} 条，跳过 ${result.skipped} 条重复记录`)
    }
  }

  const counts = pending
    ? {
        s: pending.payload.submissions.length,
        p: pending.payload.productData.length,
        v: pending.payload.surveys.length,
        at: pending.payload.exportedAt,
      }
    : null

  return (
    <>
      <div className="flex gap-2">
        <button type="button" className={btnClass} onClick={handleExport}>
          <Download className="h-3.5 w-3.5" />
          导出备份
        </button>
        <button type="button" className={btnClass} onClick={() => fileRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" />
          导入备份
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void handleFile(file)
        }}
      />

      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>导入备份</DialogTitle>
            <DialogDescription className="break-all">
              {pending?.fileName}
            </DialogDescription>
          </DialogHeader>
          {counts && (
            <div className="space-y-3 text-sm text-slate-600">
              <p>
                文件内含：商品 {counts.s} 条、产品数据 {counts.p} 条、市调 {counts.v} 条
                {counts.at && `（导出时间 ${new Date(counts.at).toLocaleString('zh-CN')}）`}
              </p>
              <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
                <p><span className="font-medium text-slate-700">合并导入</span>：只添加本机没有的记录（按记录 ID 判断），同 ID 保留本机数据，适合和同事互换。</p>
                <p className="mt-1.5"><span className="font-medium text-slate-700">覆盖导入</span>：用文件内容完全替换本机数据，本机现有记录会丢失，建议先点「导出备份」。</p>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-end">
            <button
              type="button"
              className="rounded-md border px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              onClick={() => setPending(null)}
            >
              取消
            </button>
            <button
              type="button"
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => runImport('merge')}
            >
              合并导入
            </button>
            <button
              type="button"
              className="rounded-md bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-700"
              onClick={() => runImport('overwrite')}
            >
              覆盖导入
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
