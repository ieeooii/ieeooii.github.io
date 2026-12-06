import { useEffect, useState } from 'react'

const isDark = () => document.documentElement.dataset.theme === 'dark'

// mermaid keeps global state and removes any existing element with the render id,
// so renders are serialized and every call gets a fresh id.
let queue: Promise<unknown> = Promise.resolve()
let renderCount = 0

const renderChart = (chart: string, dark: boolean) => {
  const task = queue.then(async () => {
    const { default: mermaid } = await import('mermaid')
    mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'neutral', securityLevel: 'strict' })
    const { svg } = await mermaid.render(`mermaid-svg-${++renderCount}`, chart)
    return svg
  })
  queue = task.catch(() => undefined)
  return task
}

/** Renders a mermaid code block as SVG. mermaid is loaded lazily so it only ships on pages that use it. */
export const MermaidDiagram = ({ chart }: { chart: string }) => {
  const [svg, setSvg] = useState('')
  const [dark, setDark] = useState(isDark)

  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    renderChart(chart, dark).then(
      (result) => !cancelled && setSvg(result),
      () => !cancelled && setSvg(''),
    )
    return () => {
      cancelled = true
    }
  }, [chart, dark])

  if (!svg) return <pre><code>{chart}</code></pre>
  return <div className="mermaid-diagram" dangerouslySetInnerHTML={{ __html: svg }} />
}
