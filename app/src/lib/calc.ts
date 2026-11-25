import type { ProductData } from '@/types'

/**
 * 自动计算指标（PRD §2.3 v1.2）：
 * 销售天数   = 结束时间 − 开始时间 + 1（首尾都计入）
 * 日均销售额 = 销售额 ÷ 销售天数 ÷ 门店数量
 * 毛利率     = (售价 − 进价) ÷ 售价
 * 毛利额     = 日均销售额 × 毛利率
 * QSD       = 日均销售额 ÷ 售价
 * 周转       = 箱规 ÷ QSD
 * 除零保护：除数为 0、日期无效或结果非有限数时返回 null（界面显示 "—"）
 */

function safe(value: number): number | null {
  return Number.isFinite(value) ? value : null
}

const DAY_MS = 24 * 60 * 60 * 1000

/** 销售天数：首尾都计入；日期无效或结束早于开始时返回 null */
export function salesDays(startDate: string, endDate: string): number | null {
  if (!startDate || !endDate) return null
  const start = new Date(`${startDate}T00:00:00`).getTime()
  const end = new Date(`${endDate}T00:00:00`).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null
  return Math.round((end - start) / DAY_MS) + 1
}

/** 日均销售额 = 销售额 ÷ 销售天数 ÷ 门店数量 */
export function dailySales(totalSales: number, days: number | null, storeCount: number): number | null {
  if (days === null || days === 0 || storeCount === 0) return null
  return safe(totalSales / days / storeCount)
}

export function marginRate(costPrice: number, salePrice: number): number | null {
  if (salePrice === 0) return null
  return safe((salePrice - costPrice) / salePrice)
}

export function marginAmount(daily: number | null, costPrice: number, salePrice: number): number | null {
  const rate = marginRate(costPrice, salePrice)
  if (rate === null || daily === null) return null
  return safe(daily * rate)
}

export function qsd(daily: number | null, salePrice: number): number | null {
  if (daily === null || salePrice === 0) return null
  return safe(daily / salePrice)
}

export function turnover(boxSpec: number, daily: number | null, salePrice: number): number | null {
  // 箱规缺失/为 0 时视为未知，避免把周转算成 0
  if (!Number.isFinite(boxSpec) || boxSpec <= 0) return null
  const q = qsd(daily, salePrice)
  if (q === null || q === 0) return null
  return safe(boxSpec / q)
}

export interface ComputedMetrics {
  salesDays: number | null
  dailySales: number | null
  marginRate: number | null
  marginAmount: number | null
  qsd: number | null
  turnover: number | null
}

export function computeAll(
  d: Pick<ProductData, 'costPrice' | 'salePrice' | 'boxSpec' | 'startDate' | 'endDate' | 'totalSales' | 'storeCount'>,
): ComputedMetrics {
  const days = salesDays(d.startDate, d.endDate)
  const daily = dailySales(d.totalSales, days, d.storeCount)
  return {
    salesDays: days,
    dailySales: daily,
    marginRate: marginRate(d.costPrice, d.salePrice),
    marginAmount: marginAmount(daily, d.costPrice, d.salePrice),
    qsd: qsd(daily, d.salePrice),
    turnover: turnover(d.boxSpec, daily, d.salePrice),
  }
}

/**
 * 直接对比价（PRD v1.3）：
 * 对比价 = 渠道市调价格 ÷ 渠道市调重量 × 市调商品的重量（规格 g）
 * 渠道价格/重量为空或为 0、市调商品重量为 0 时返回 null
 */
export function comparePrice(
  channelPrice: number | null,
  channelWeight: number | null,
  baseWeight: number,
): number | null {
  if (channelPrice === null || channelWeight === null) return null
  if (channelWeight === 0 || baseWeight === 0) return null
  return safe((channelPrice / channelWeight) * baseWeight)
}

/** 百分比格式化：0.4737 → "47.4%"，null → "—" */
export function fmtPercent(v: number | null, digits = 1): string {
  return v === null ? '—' : `${(v * 100).toFixed(digits)}%`
}

/** 数字格式化：保留指定位数，null → "—" */
export function fmtNumber(v: number | null, digits = 2): string {
  return v === null ? '—' : v.toFixed(digits)
}
