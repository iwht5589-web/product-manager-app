import { useMemo, useState } from 'react'
import { Bot, Settings2, Sparkles, Copy, Check, Loader2, ChevronDown, ChevronUp, Save, Trash2, History } from 'lucide-react'
import { useAppData } from '@/hooks/useAppData'
import { marginRate, fmtPercent, fmtNumber, comparePrice } from '@/lib/calc'
import { CHANNEL_GROUPS } from '@/lib/channels'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

/** AI 接口配置（OpenAI 兼容格式），仅存本机 localStorage */
interface AiConfig {
  baseUrl: string
  model: string
  apiKey: string
  /** 业务背景/长期要求：每次生成都会附加到提示词 */
  context: string
}

const CONFIG_KEY = 'pm-app-ai-config'

const DEFAULT_CONFIG: AiConfig = {
  baseUrl: 'https://api.deepseek.com/v1',
  model: 'deepseek-chat',
  apiKey: '',
  context: '',
}

function loadConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return DEFAULT_CONFIG
}

/** 已保存的 AI 分析结果（存本机 localStorage） */
interface SavedResult {
  id: string
  /** 商品名称 */
  productName: string
  /** 关联市调商品名称（无则空字符串） */
  surveyName: string
  /** AI 输出全文 */
  content: string
  /** 保存时间 YYYY-MM-DD HH:mm */
  createdAt: string
}

const RESULTS_KEY = 'pm-app-ai-results'

function loadResults(): SavedResult[] {
  try {
    const raw = localStorage.getItem(RESULTS_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  return []
}

function nowText(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 调用 OpenAI 兼容的 chat/completions 接口 */
async function callAi(config: AiConfig, prompt: string): Promise<string> {
  const res = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        {
          role: 'system',
          content:
            '你是一位资深的零售采购与商品管理顾问，擅长休闲食品/快消品的选品评估与定价策略。回答用中文，条理清晰、务实具体，避免空话套话。',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
    }),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    if (res.status === 401) throw new Error('API Key 无效或已过期，请检查设置中的 Key')
    if (res.status === 402) throw new Error('账户余额不足，请到服务商平台充值')
    if (res.status === 429) throw new Error('请求太频繁，请稍后再试')
    throw new Error(`请求失败（${res.status}）${text.slice(0, 120)}`)
  }
  const data = await res.json()
  const content: unknown = data?.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) throw new Error('AI 返回内容为空，请重试')
  return content
}

export default function AIAssistant() {
  const { submissions, surveys } = useAppData()
  const [config, setConfig] = useState<AiConfig>(loadConfig)
  const [showSettings, setShowSettings] = useState(() => !loadConfig().apiKey)
  const [saved, setSaved] = useState(false)
  const [submissionId, setSubmissionId] = useState('')
  const [surveyId, setSurveyId] = useState('none')
  const [extra, setExtra] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [savedResults, setSavedResults] = useState<SavedResult[]>(loadResults)
  const [resultSaved, setResultSaved] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const product = useMemo(
    () => submissions.find((s) => s.id === submissionId) ?? null,
    [submissions, submissionId],
  )
  const survey = useMemo(
    () => (surveyId === 'none' ? null : surveys.find((s) => s.id === surveyId) ?? null),
    [surveys, surveyId],
  )

  /** 市调渠道比价摘要（供预览与拼 prompt 共用） */
  const surveySummary = useMemo(() => {
    if (!survey) return []
    return CHANNEL_GROUPS.flatMap((g) =>
      g.channels.map((ch) => {
        const e = survey.entries[ch]
        const cp = e ? comparePrice(e.price, e.weight, survey.specWeight) : null
        return { channel: ch, group: g.name, entry: e ?? null, compare: cp }
      }),
    ).filter((r) => r.compare !== null)
  }, [survey])

  const saveConfig = () => {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  /** 保存当前生成结果到本机历史记录 */
  const saveResult = () => {
    if (!result || !product) return
    const item: SavedResult = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      productName: product.name,
      surveyName: survey?.name ?? '',
      content: result,
      createdAt: nowText(),
    }
    const next = [item, ...savedResults]
    setSavedResults(next)
    localStorage.setItem(RESULTS_KEY, JSON.stringify(next))
    setResultSaved(true)
    setTimeout(() => setResultSaved(false), 1500)
  }

  /** 删除一条历史记录 */
  const deleteResult = (id: string) => {
    const next = savedResults.filter((r) => r.id !== id)
    setSavedResults(next)
    localStorage.setItem(RESULTS_KEY, JSON.stringify(next))
  }

  /** 复制任意文本 */
  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* 剪贴板不可用时忽略 */
    }
  }

  const buildPrompt = (): string => {
    if (!product) return ''
    const mr = product.unitPrice ? marginRate(product.costPrice, product.unitPrice) : null
    const lines: string[] = []
    // 业务背景/长期要求（接口设置中配置，每次生效）
    if (config.context.trim()) {
      lines.push('—— 我的业务背景与长期要求（分析时必须遵守）——', config.context.trim(), '')
    }
    lines.push(
      '请根据以下商品信息，输出两大部分，只用这两个大标题：',
      '',
      '【选品理由】围绕以下 3 点输出，每一点不用写全所有维度，挑针对该商品最有说服力的点写即可：',
      '1.品类现状：讲述细分品类当前表现情况（可从商品数、销售占比、品效、销售同比、市场情况等维度描述），以及细分品类当前要解决的问题（可从差异性、价差、毛利率、丰富度、趋势性等维度描述）；',
      '2.商品定位：该单品在细分品类的定位是什么、能够解决什么问题（可从解决价差、解决毛利率、补充缺失品类、拓展高品效规格/口味、测试市场趋势性商品等维度描述）；',
      '3.单品竞争力：为什么选到这个单品（可从单品市场份额、规格选择、价格竞争力、性价比等维度描述）。',
      '',
      '【定价建议】给出建议零售价（具体数字）和定价逻辑；如有关联市调数据，结合各渠道价格带说明。不要输出如何提升毛利的建议。',
      '',
      '整体输出控制在 400 字以内，务实具体，不空泛。数据中没有依据的信息请标注"预估"。',
      '',
      '—— 商品信息 ——',
      `产品名称：${product.name}`,
      `品类：${product.category || '未分类'}`,
      `进价：¥${product.costPrice.toFixed(2)}`,
      `售价：¥${product.salePrice.toFixed(2)}`,
      `单价：${product.unitPrice == null ? '未填' : `¥${product.unitPrice.toFixed(2)}`}`,
      `购买数量：${product.quantity ?? '未填'}`,
      `箱规：${product.boxSpec == null ? '未填' : `${product.boxSpec} 件/箱`}`,
      `毛利率：${fmtPercent(mr)}`,
      `供应商：${product.supplier || '未填'}`,
      `当前状态：${product.status === 'testing' ? '测试中' : '正常'}`,
    )
    // 品类现状数据（从商品模块真实统计）
    if (product.category) {
      const peers = submissions.filter((s) => s.category === product.category)
      const rates = peers
        .map((s) => (s.unitPrice == null ? null : marginRate(s.costPrice, s.unitPrice)))
        .filter((r): r is number => r !== null)
      const units = peers.map((s) => s.unitPrice).filter((v): v is number => v != null)
      lines.push(
        '',
        '—— 该品类现有数据 ——',
        `品类商品数：${peers.length} 个`,
        `平均单价：${units.length ? `¥${fmtNumber(units.reduce((a, b) => a + b, 0) / units.length)}` : '暂无'}`,
        `平均毛利率：${rates.length ? fmtPercent(rates.reduce((a, b) => a + b, 0) / rates.length) : '暂无'}`,
      )
    }
    if (survey) {
      lines.push(
        '',
        '—— 关联市调数据 ——',
        `市调商品：${survey.name}（规格 ${survey.specWeight}g，价格 ¥${survey.price.toFixed(2)}）`,
      )
      if (surveySummary.length > 0) {
        lines.push('各渠道直接对比价（已折算为同等规格）：')
        for (const r of surveySummary) {
          lines.push(
            `- ${r.channel}（${r.group}）：¥${fmtNumber(r.compare)}${r.entry?.productName ? `，在售「${r.entry.productName}」` : ''}`,
          )
        }
        const min = Math.min(...surveySummary.map((r) => r.compare as number))
        lines.push(`最低对比价：¥${fmtNumber(min)}`)
      } else {
        lines.push('（各渠道暂无调研数据）')
      }
    }
    // 本次补充要求（单次生效，最高优先级）
    if (extra.trim()) {
      lines.push(
        '',
        '—— 本次补充要求（最高优先级，必须执行）——',
        extra.trim(),
        '',
        '重要：上述补充要求必须体现在输出中。若补充要求与前文的格式、结构或字数限制冲突，以补充要求为准（例如补充要求指定了输出结构，就按补充要求的结构输出）。',
      )
    }
    return lines.join('\n')
  }

  const handleGenerate = async () => {
    setError('')
    setResult('')
    setResultSaved(false)
    if (!config.apiKey.trim()) {
      setError('请先在上方「接口设置」中填入 API Key')
      setShowSettings(true)
      return
    }
    if (!product) {
      setError('请先选择一个商品')
      return
    }
    setLoading(true)
    try {
      const text = await callAi(config, buildPrompt())
      setResult(text)
    } catch (err) {
      if (err instanceof TypeError) {
        setError('网络请求失败：请检查网络连接，或接口地址是否正确')
      } else {
        setError(err instanceof Error ? err.message : '生成失败，请重试')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      {/* 顶部：标题 + 设置开关 */}
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 whitespace-nowrap text-2xl font-bold text-slate-800">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25">
            <Bot className="h-5 w-5" />
          </span>
          AI 助理
        </h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowHistory((v) => !v)}>
            <History className="mr-1.5 h-4 w-4" />
            历史记录（{savedResults.length}）
            {showHistory ? (
              <ChevronUp className="ml-1 h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="ml-1 h-3.5 w-3.5" />
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowSettings((v) => !v)}>
            <Settings2 className="mr-1.5 h-4 w-4" />
            接口设置
            {showSettings ? (
              <ChevronUp className="ml-1 h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="ml-1 h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>

      {/* 接口设置 */}
      {showSettings && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-700">AI 接口设置（仅保存在本机）</p>
          <p className="mt-1 text-xs text-slate-400">
            默认使用 DeepSeek（platform.deepseek.com 注册并创建 API Key）；也兼容 Kimi、通义千问等
            OpenAI 格式接口，修改接口地址与模型名即可。
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ai-base">接口地址</Label>
              <Input
                id="ai-base"
                className="mt-1.5 font-mono text-sm"
                value={config.baseUrl}
                onChange={(e) => setConfig((c) => ({ ...c, baseUrl: e.target.value }))}
                placeholder="https://api.deepseek.com/v1"
              />
            </div>
            <div>
              <Label htmlFor="ai-model">模型</Label>
              <Input
                id="ai-model"
                className="mt-1.5 font-mono text-sm"
                value={config.model}
                onChange={(e) => setConfig((c) => ({ ...c, model: e.target.value }))}
                placeholder="deepseek-chat"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ai-key">API Key</Label>
              <div className="mt-1.5 flex gap-2">
                <Input
                  id="ai-key"
                  type="password"
                  className="font-mono text-sm"
                  value={config.apiKey}
                  onChange={(e) => setConfig((c) => ({ ...c, apiKey: e.target.value }))}
                  placeholder="sk-..."
                />
                <Button onClick={saveConfig} variant="outline" className="shrink-0">
                  {saved ? (
                    <>
                      <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
                      已保存
                    </>
                  ) : (
                    '保存设置'
                  )}
                </Button>
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ai-context">业务背景 / 长期要求（定制输出，每次生成都生效）</Label>
              <Textarea
                id="ai-context"
                className="mt-1.5 text-sm"
                rows={4}
                value={config.context}
                onChange={(e) => setConfig((c) => ({ ...c, context: e.target.value }))}
                placeholder={'例如：\n我们是休闲食品经销商，主供折扣渠道与社区团购。\n毛利率低于 30% 的商品不建议引进。\n输出格式：选品理由分 3 点，定价建议必须给具体数字。'}
              />
              <p className="mt-1 text-xs text-slate-400">
                写清楚你的业务情况、毛利底线、输出格式偏好等，AI 每次分析都会遵守
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 选择商品 + 市调 */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-700">选择商品（必选）</p>
          <Select value={submissionId} onValueChange={setSubmissionId}>
            <SelectTrigger className="mt-2">
              <SelectValue placeholder="从商品模块中选择" />
            </SelectTrigger>
            <SelectContent>
              {submissions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                  {s.category ? `（${s.category}）` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {submissions.length === 0 && (
            <p className="mt-2 text-xs text-slate-400">商品模块还没有数据，请先在「商品」中新增</p>
          )}
          {product && (
            <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 font-mono text-xs leading-6 text-slate-600">
              <p>
                {product.name}
                {product.category && (
                  <Badge variant="outline" className="ml-2 text-slate-500">
                    {product.category}
                  </Badge>
                )}
              </p>
              <p>
                进价 ¥{product.costPrice.toFixed(2)} ｜ 售价 ¥{product.salePrice.toFixed(2)} ｜ 单价{' '}
                {product.unitPrice == null ? '—' : `¥${product.unitPrice.toFixed(2)}`} ｜ 箱规{' '}
                {product.boxSpec == null ? '—' : `${product.boxSpec} 件/箱`} ｜ 毛利率{' '}
                {product.unitPrice == null
                  ? '—'
                  : fmtPercent(marginRate(product.costPrice, product.unitPrice))}
              </p>
              <p className="text-slate-400">供应商：{product.supplier || '—'}</p>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-700">关联市调商品（可选）</p>
          <Select value={surveyId} onValueChange={setSurveyId}>
            <SelectTrigger className="mt-2">
              <SelectValue placeholder="不关联" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">不关联</SelectItem>
              {surveys.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}（{s.specWeight}g）
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {survey && (
            <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 font-mono text-xs leading-6 text-slate-600">
              <p>
                {survey.name}：规格 {survey.specWeight}g ｜ 价格 ¥{survey.price.toFixed(2)}
              </p>
              {surveySummary.length > 0 ? (
                <p>
                  渠道对比价 {surveySummary.length} 条，最低 ¥
                  {fmtNumber(Math.min(...surveySummary.map((r) => r.compare as number)))}，最高 ¥
                  {fmtNumber(Math.max(...surveySummary.map((r) => r.compare as number)))}
                </p>
              ) : (
                <p className="text-slate-400">各渠道暂无调研数据</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 补充要求 + 生成按钮 */}
      <div className="mt-5">
        <Label htmlFor="ai-extra">本次补充要求（可选，仅本次生效）</Label>
        <Textarea
          id="ai-extra"
          className="mt-1.5 text-sm"
          rows={4}
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          placeholder={'例如：\n1.品类现状：讲述细分品类当前表现情况\n2.商品定位：该单品在细分品类的定位是什么，能够解决什么问题\n3.单品竞争力：为什么选到这个单品'}
        />
      </div>
      <div className="mt-3">
        <Button onClick={handleGenerate} disabled={loading} size="lg">
          {loading ? (
            <>
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              AI 分析中…
            </>
          ) : (
            <>
              <Sparkles className="mr-1.5 h-4 w-4" />
              AI 生成选品理由与定价建议
            </>
          )}
        </Button>
        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
      </div>

      {/* 结果 */}
      {result && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              AI 分析结果
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={saveResult}>
                {resultSaved ? (
                  <>
                    <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
                    已保存
                  </>
                ) : (
                  <>
                    <Save className="mr-1.5 h-4 w-4" />
                    保存
                  </>
                )}
              </Button>
              <Button variant="outline" size="sm" onClick={() => copyText(result)}>
                {copied ? (
                  <>
                    <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-4 w-4" />
                    复制结果
                  </>
                )}
              </Button>
            </div>
          </div>
          <div className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-7 text-slate-700">
            {result}
          </div>
        </div>
      )}

      {/* 历史记录 */}
      {showHistory && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <History className="h-4 w-4 text-indigo-500" />
            历史记录（共 {savedResults.length} 条，保存在本机）
          </p>
          {savedResults.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">
              还没有保存的记录，生成结果后点「保存」即可留存
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {savedResults.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-200">
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      onClick={() => setExpandedId((v) => (v === r.id ? null : r.id))}
                    >
                      <span className="truncate text-sm font-medium text-slate-700">
                        {r.productName}
                      </span>
                      {r.surveyName && (
                        <Badge variant="outline" className="shrink-0 text-slate-500">
                          市调：{r.surveyName}
                        </Badge>
                      )}
                      <span className="shrink-0 text-xs text-slate-400">{r.createdAt}</span>
                      {expandedId === r.id ? (
                        <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                    </button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0"
                      title="复制"
                      onClick={() => copyText(r.content)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0 text-red-500 hover:bg-red-50 hover:text-red-600"
                      title="删除"
                      onClick={() => deleteResult(r.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {expandedId === r.id && (
                    <div className="whitespace-pre-wrap border-t border-slate-100 bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-700">
                      {r.content}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
