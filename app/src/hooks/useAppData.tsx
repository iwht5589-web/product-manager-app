import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { ChannelEntry, MarketSurvey, ProductData, Submission } from '@/types'
import { STORAGE_KEYS, load, save, uuid } from '@/lib/storage'

interface AppDataContextValue {
  submissions: Submission[]
  productData: ProductData[]
  surveys: MarketSurvey[]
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
    load<Submission[]>(STORAGE_KEYS.submissions, []).map((s) => ({
      ...s,
      category: s.category ?? '',
      quantity: s.quantity ?? null,
      boxSpec: s.boxSpec ?? null,
    })),
  )
  const [productData, setProductData] = useState<ProductData[]>(() => {
    const raw = load<ProductData[]>(STORAGE_KEYS.productData, [])
    // v1.1 → v1.2 迁移：旧记录的 date/dailySales 转换为时间段结构
    // v1.3 → v1.4 迁移：补充门店名称字段
    return raw.map((p) => {
      const legacy = p as ProductData & { date?: string; dailySales?: number }
      return {
        ...p,
        startDate: legacy.startDate ?? legacy.date ?? '',
        endDate: legacy.endDate ?? legacy.date ?? '',
        totalSales: legacy.totalSales ?? legacy.dailySales ?? 0,
        storeCount: legacy.storeCount ?? 1,
        storeName: legacy.storeName ?? '',
      }
    })
  })
  const [surveys, setSurveys] = useState<MarketSurvey[]>(() =>
    load<MarketSurvey[]>(STORAGE_KEYS.surveys, []),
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
