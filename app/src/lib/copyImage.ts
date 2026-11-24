import html2canvas from 'html2canvas'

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
