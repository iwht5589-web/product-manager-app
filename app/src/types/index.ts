/** 商品状态：测试 / 正常（v1.4 由「提报清单」更名为「商品」） */
export type SubmissionStatus = 'testing' | 'normal'

/** 商品记录（PRD §4 v1.4） */
export interface Submission {
  id: string
  /** 产品名称（必填） */
  name: string
  /** 品类（v1.4；旧数据为空字符串） */
  category: string
  /** 进价（必填） */
  costPrice: number
  /** 售价（必填） */
  salePrice: number
  /** 购买数量（v1.4；null = 未填/旧数据） */
  quantity: number | null
  /** 箱规：每箱多少件（v1.7 新增；null = 未填/旧数据） */
  boxSpec: number | null
  /** 单价（必填；毛利率 = (单价 − 进价) ÷ 单价 自动生成） */
  unitPrice: number
  /** 供应商 */
  supplier: string
  /** 产品图片 Base64，无图为空字符串 */
  image: string
  /** 提报时间 YYYY-MM-DD */
  submitTime: string
  /** 最终状态 */
  status: SubmissionStatus
}

/** 产品数据记录（PRD §4 v1.4），手动填 9 项，其余自动计算 */
export interface ProductData {
  id: string
  /** 产品名称（必填；同名商品自动带出其他信息，最多 4 条时间段记录） */
  name: string
  /** 进价（必填） */
  costPrice: number
  /** 售价（必填） */
  salePrice: number
  /** 箱规：每箱多少件 */
  boxSpec: number
  /** 时间段：开始时间 YYYY-MM-DD */
  startDate: string
  /** 时间段：结束时间 YYYY-MM-DD */
  endDate: string
  /** 销售额（该时间段总销售额） */
  totalSales: number
  /** 门店数量 */
  storeCount: number
  /** 门店名称（v1.4，选填） */
  storeName: string
}

/** 单个渠道的市调数据（PRD v1.3）；无调研时三个字段为 null，显示 "/" */
export interface ChannelEntry {
  /** 渠道在售商品名称 */
  productName: string
  /** 渠道市调价格 */
  price: number | null
  /** 渠道市调重量/g */
  weight: number | null
}

/** 市调记录（PRD v1.3）：一个市调商品 + 各固定渠道的调研数据 */
export interface MarketSurvey {
  id: string
  /** 市调商品名称（必填） */
  name: string
  /** 规格（重量/g，数字；同时作为对比价折算基准重量） */
  specWeight: number
  /** 市调商品价格 */
  price: number
  /** 渠道名 → 调研数据 */
  entries: Record<string, ChannelEntry>
  /** 创建时间 YYYY-MM-DD */
  createdAt: string
}
