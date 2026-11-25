import html2canvas from 'html2canvas'

/** 把克隆节点中的 input/textarea 替换为纯文本 span
 *  解决两个问题：
 *  1. html2canvas 渲染 input 时文字基线错误、内容被裁切
 *  2. 复制为文字时 input 的值不在 innerText 里 */
function replaceInputsWithText(root: ParentNode): void {
  root.querySelectorAll('input, textarea').forEach((el) => {
    const input = el as HTMLInputElement
    const span = document.createElement('span')
    // 空值时沿用占位符（如市调表格的 "/"）
    span.textContent = input.value !== '' ? input.value : (input.placeholder ?? '')
    const cs = getComputedStyle(input)
    span.style.font = cs.font
    span.style.color = cs.color
    span.style.textAlign = cs.textAlign
    span.style.display = 'inline-block'
    span.style.width = '100%'
    span.style.lineHeight = 'normal'
    el.replaceWith(span)
  })
}

/** 把指定元素生成 PNG 并复制到剪贴板（PRD v1.4 复制图片功能）
 *  剪贴板不可用时降级为下载 PNG 文件
 *  说明：内嵌浏览器不支持 SVG foreignObject 渲染（html-to-image 会永久挂起），
 *  因此使用 html2canvas 直接绘制 DOM；并加 15 秒超时保护，避免任何环境卡死 */
export async function copyElementAsImage(el: HTMLElement, filename: string): Promise<'copied' | 'downloaded'> {
  const canvas = await Promise.race([
    html2canvas(el, {
      backgroundColor: '#f8fafc',
      scale: 2,
      useCORS: true,
      logging: false,
      // 克隆文档中先把输入框替换成纯文本，避免文字裁切
      onclone: (doc) => replaceInputsWithText(doc),
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('图片生成超时，请重试')), 15000),
    ),
  ])
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('图片生成失败')
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    return 'copied'
  } catch {
    // 降级：下载文件
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${filename}.png`
    a.click()
    URL.revokeObjectURL(url)
    return 'downloaded'
  }
}

/** 复制纯文字到剪贴板：优先 Clipboard API（HTTPS/localhost），
 *  降级为 execCommand（兼容公司内网 http://IP 访问的非安全上下文） */
async function writeTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // 继续走降级方案
    }
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.left = '-99999px'
  ta.style.top = '0'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  ta.remove()
  if (!ok) throw new Error('当前环境不支持剪贴板复制文字')
}

/** 把指定元素的内容以纯文字形式复制到剪贴板（含输入框的值，剔除按钮等操作控件） */
export async function copyElementAsText(el: HTMLElement): Promise<void> {
  const clone = el.cloneNode(true) as HTMLElement
  replaceInputsWithText(clone)
  // 剔除按钮等操作控件，只留内容
  clone.querySelectorAll('button, svg').forEach((n) => n.remove())
  // innerText 需要元素渲染在文档中才有正确换行，先挂载到屏幕外再读取
  // 注意：不能用 visibility:hidden，否则 innerText 返回空字符串
  clone.style.position = 'absolute'
  clone.style.left = '-99999px'
  clone.style.top = '0'
  document.body.appendChild(clone)
  const text = clone.innerText
  clone.remove()
  if (!text.trim()) throw new Error('没有可复制的文字内容')
  await writeTextToClipboard(text)
}
