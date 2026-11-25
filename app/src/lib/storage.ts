/** localStorage 持久化封装（PRD §4） */

export const STORAGE_KEYS = {
  submissions: 'pm-app-submissions',
  productData: 'pm-app-product-data',
  surveys: 'pm-app-surveys',
} as const

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** 读取数组型数据；数据损坏或不是数组时返回空数组，避免启动白屏 */
export function loadArray<T>(key: string): T[] {
  const value = load<unknown>(key, [])
  return Array.isArray(value) ? (value as T[]) : []
}

export function save<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    // 存储超限（多为图片过大）时提示，不中断操作
    console.error('本地存储失败：', e)
    alert('保存失败：本地存储空间不足，请尝试更小的图片。')
  }
}

/** 生成简单 uuid */
export function uuid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
