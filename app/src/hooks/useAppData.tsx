import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { ChannelEntry, MarketSurvey, ProductData, Submission } from '@/types'
import { STORAGE_KEYS, loadArray, save, uuid } from '@/lib/storage'
import { mergeById, type BackupData, type ImportResult } from '@/lib/backup'
import { normalizeProductData, normalizeSubmission, normalizeSurvey } from '@/lib/normalize'

interface AppDataContextValue {
  submissions: Submission[]
  productData: ProductData[]
  surveys: MarketSurvey[]
  /** 导入备份：merge 只添加本机没有的记录（同 id 保留本机），overwrite 完全替换 */
  importData: (data: BackupData, mode: 'merge' | 'overwrite') => ImportResult
  addSubmission: (d: Omit<Submission, 'id'>) => Submission
  updateSubmission: (id: string, patch: Partial<Omit<Submission, 'id'>>) => void
  removeSubmission: (id: string) => void
  addProductData: (d: Omit<ProductData, 'id'>) => ProductData
  updateProductData: (id: string, patch: Partial<Omit<ProductData, 'id'>>) => void
  removeProductData: (id: string) => void
  addSurvey: (d: Omit<MarketSurvey, 'id' | 'entries'>) => MarketSurvey
  updateSurvey: (id: string, patch: Partial<Omit<MarketSurvey, 'id' | 'entries'>>) => void
  removeSurvey: (id: string) => void
  /** 更新某市调某个渠道的调研数据（PRD v1.3） */
  setChannelEntry: (surveyId: string, channel: string, entry: ChannelEntry) => void
}

const AppDataContext = createContext<AppDataContextValue | null>(null)

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [submissions, setSubmissions] = useState<Submission[]>(() =>
    // v1.3 → v1.4 迁移：补充品类/购买数量字段；v1.6 → v1.7 迁移：补充箱规字段
    loadArray<Submission>(STORAGE_KEYS.submissions).map(normalizeSubmission),
  )
  const [productData, setProductData] = useState<ProductData[]>(() =>
    // v1.1 → v1.2 迁移：旧记录的 date/dailySales 转换为时间段结构
    // v1.3 → v1.4 迁移：补充门店名称字段
    loadArray<ProductData>(STORAGE_KEYS.productData).map(normalizeProductData),
  )
  const [surveys, setSurveys] = useState<MarketSurvey[]>(() =>
    loadArray<MarketSurvey>(STORAGE_KEYS.surveys).map(normalizeSurvey),
  )

  // 每次变更立即自动落盘（PRD §3.5）
  useEffect(() => {
    save(STORAGE_KEYS.submissions, submissions)
  }, [submissions])
  useEffect(() => {
    save(STORAGE_KEYS.productData, productData)
  }, [productData])
  useEffect(() => {
    save(STORAGE_KEYS.surveys, surveys)
  }, [surveys])

  const value: AppDataContextValue = {
    submissions,
    productData,
    surveys,
    importData(data, mode) {
      if (mode === 'overwrite') {
        setSubmissions(data.submissions)
        setProductData(data.productData)
        setSurveys(data.surveys)
        return {
          added: data.submissions.length + data.productData.length + data.surveys.length,
          skipped: 0,
        }
      }
      const s = mergeById(submissions, data.submissions)
      const p = mergeById(productData, data.productData)
      const v = mergeById(surveys, data.surveys)
      setSubmissions(s.list)
      setProductData(p.list)
      setSurveys(v.list)
      return {
        added: s.added.length + p.added.length + v.added.length,
        skipped: s.skipped + p.skipped + v.skipped,
      }
    },
    addSubmission(d) {
      const item: Submission = { ...d, id: uuid() }
      setSubmissions((prev) => [item, ...prev])
      return item
    },
    updateSubmission(id, patch) {
      setSubmissions((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
    },
    removeSubmission(id) {
      setSubmissions((prev) => prev.filter((s) => s.id !== id))
    },
    addProductData(d) {
      const item: ProductData = { ...d, id: uuid() }
      setProductData((prev) => [item, ...prev])
      return item
    },
    updateProductData(id, patch) {
      setProductData((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
    },
    removeProductData(id) {
      setProductData((prev) => prev.filter((p) => p.id !== id))
    },
    addSurvey(d) {
      const item: MarketSurvey = { ...d, id: uuid(), entries: {} }
      setSurveys((prev) => [item, ...prev])
      return item
    },
    updateSurvey(id, patch) {
      setSurveys((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
    },
    removeSurvey(id) {
      setSurveys((prev) => prev.filter((s) => s.id !== id))
    },
    setChannelEntry(surveyId, channel, entry) {
      setSurveys((prev) =>
        prev.map((s) =>
          s.id === surveyId ? { ...s, entries: { ...s.entries, [channel]: entry } } : s,
        ),
      )
    },
  }

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext)
  if (!ctx) throw new Error('useAppData 必须在 AppDataProvider 内使用')
  return ctx
}
