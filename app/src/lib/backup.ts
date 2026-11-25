/** 数据备份：导出为 JSON 文件、读取并校验备份文件（含图片 Base64，单文件即可完整搬迁） */

import type { MarketSurvey, ProductData, Submission } from '@/types'
import { normalizeProductData, normalizeSubmission, normalizeSurvey } from '@/lib/normalize'

const APP_TAG = 'duoletun-pm-app'

export interface BackupData {
  submissions: Submission[]
  productData: ProductData[]
  surveys: MarketSurvey[]
}

export interface BackupPayload extends BackupData {
  app: typeof APP_TAG
  version: 1
  exportedAt: string
}

/** 组装备份内容 */
export function buildBackup(data: BackupData): BackupPayload {
  return {
    app: APP_TAG,
    version: 1,
    exportedAt: new Date().toISOString(),
    submissions: data.submissions,
    productData: data.productData,
    surveys: data.surveys,
  }
}

function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

/** 下载备份文件 */
export function downloadBackup(data: BackupData): string {
  const payload = buildBackup(data)
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const fileName = `多乐囤商品部-数据备份-${stamp(new Date())}.json`
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // 立即 revoke 在部分浏览器会中断下载，延迟释放
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return fileName
}

function asArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`备份文件缺少「${label}」数据`)
  return value
}

/** 解析并校验备份文件；数据不合法时抛出可直接展示给用户的错误 */
export function parseBackup(text: string): BackupPayload {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('文件不是有效的 JSON，可能已损坏或不是备份文件')
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('备份文件格式不正确')
  }
  const obj = raw as Record<string, unknown>
  const submissions = asArray(obj.submissions, '商品')
  const productData = asArray(obj.productData, '产品数据')
  const surveys = asArray(obj.surveys, '市调')
  if (submissions.length + productData.length + surveys.length === 0) {
    throw new Error('备份文件里没有任何记录')
  }

  const needId = (item: unknown): string => {
    const id = (item as { id?: unknown } | null)?.id
    if (typeof id !== 'string' || id === '') throw new Error('备份文件中有记录缺少 id，无法导入')
    return id
  }
  submissions.forEach(needId)
  productData.forEach(needId)
  surveys.forEach(needId)

  return {
    app: APP_TAG,
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : '',
    submissions: submissions.map((s) => normalizeSubmission(s as Submission)),
    productData: productData.map((p) => normalizeProductData(p as ProductData)),
    surveys: surveys.map((s) => normalizeSurvey(s as MarketSurvey)),
  }
}

/** 按 id 合并：只添加本机没有的记录，同 id 保留本机数据 */
export function mergeById<T extends { id: string }>(
  current: T[],
  incoming: T[],
): { list: T[]; added: T[]; skipped: number } {
  const known = new Set(current.map((item) => item.id))
  const added: T[] = []
  for (const item of incoming) {
    if (known.has(item.id)) continue
    known.add(item.id)
    added.push(item)
  }
  return { list: [...current, ...added], added, skipped: incoming.length - added.length }
}

/** 导入结果统计，用于提示用户 */
export interface ImportResult {
  added: number
  skipped: number
}

/** 备份里的记录总数 */
export function countRecords(data: BackupData): number {
  return data.submissions.length + data.productData.length + data.surveys.length
}
