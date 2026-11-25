/** 旧数据迁移与结构规整（供本地读取与备份导入共用，PRD v1.3~v1.7 字段演进） */

import type { MarketSurvey, ProductData, Submission } from '@/types'

/** 补全商品旧数据缺失字段：品类 / 购买数量 / 箱规 */
export function normalizeSubmission(s: Submission): Submission {
  return {
    ...s,
    category: s.category ?? '',
    quantity: s.quantity ?? null,
    boxSpec: s.boxSpec ?? null,
  }
}

/** 补全产品数据旧字段：date → 时间段、门店名称、箱规 */
export function normalizeProductData(p: ProductData): ProductData {
  const legacy = p as ProductData & { date?: string; dailySales?: number }
  return {
    ...p,
    startDate: legacy.startDate ?? legacy.date ?? '',
    endDate: legacy.endDate ?? legacy.date ?? '',
    totalSales: legacy.totalSales ?? legacy.dailySales ?? 0,
    storeCount: legacy.storeCount ?? 1,
    storeName: legacy.storeName ?? '',
    boxSpec: legacy.boxSpec ?? 0,
  }
}

/** 保证市调的渠道数据是对象（防止坏数据导致渲染报错） */
export function normalizeSurvey(s: MarketSurvey): MarketSurvey {
  const entries =
    s.entries && typeof s.entries === 'object' && !Array.isArray(s.entries) ? s.entries : {}
  return { ...s, entries }
}
