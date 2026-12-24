// PDF text-layer helpers: ignore outer-margin review line numbers (ICME/IEEE/CVPR)
// and repair soft line breaks / hyphenation before sending selections to translation.

const COMPOUND_PREFIX = /\b(?:multi|full|mask|true|per|dual|cross|within|non|self|sub|pre|post|over|under|co|re|inter|intra|real|time|end|low|high|two|three|one|half|mid|fine|open|closed|zero|single|double|batch|frame|window|sensor|view|class|label|feature|stream|edge|cloud|model|layer|bit|byte|row|col|well|long|short|top|macro|micro|human|subject|training|fixed|run|on|off|in|out|up|down|state|task|user|cost|data|power|energy|latency|memory|cache|hardware|software|device|client|server|channel|signal|weight|loss|score|rate|level|scale|stage|step|block|thread|warp|kernel|graph|node|tree|path|line|word|text|file|code|test|case|seed|fold|split|set|pair|wise|aware|only|free|based|driven|guided|matched|bound|centric|side|wide|deep|light|heavy)-$/i

function isAscendingRun(items) {
  if (items.length < 2) return false
  let steps = 0
  for (let i = 1; i < items.length; i++) {
    const diff = items[i].num - items[i - 1].num
    if (diff < 0 || diff > 15) return false
    if (diff >= 1 && diff <= 5) steps++
  }
  return steps >= 1
}

export function suppressMarginLineNumbers(surface, overlay) {
  if (!surface || !overlay) return
  const pageRect = surface.getBoundingClientRect()
  if (!pageRect.width || pageRect.width < 100) return
  const left = [], right = []
  for (const span of overlay.querySelectorAll('span')) {
    const text = span.textContent?.trim()
    if (!text || !/^\d{1,4}$/.test(text)) continue
    const r = span.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const relLeft = (r.left - pageRect.left) / pageRect.width
    const relRight = (r.right - pageRect.left) / pageRect.width
    const entry = { span, num: Number(text), top: r.top }
    if (relRight < 0.115) left.push(entry)
    else if (relLeft > 0.885) right.push(entry)
  }
  for (const bucket of [left, right]) {
    if (bucket.length < 4) continue
    bucket.sort((a, b) => a.top - b.top)
    let ascending = 0
    for (let i = 1; i < bucket.length; i++) {
      const diff = bucket[i].num - bucket[i - 1].num
      if (diff >= 1 && diff <= 5) ascending++
    }
    if (ascending >= 3) {
      for (const item of bucket) {
        item.span.classList.add('pdfLineNum')
        item.span.setAttribute('aria-hidden', 'true')
      }
    }
  }
}

export function extractPdfSelectionText(selection) {
  if (!selection || selection.isCollapsed || !selection.rangeCount) return ''
  try {
    const frag = selection.getRangeAt(0).cloneContents()
    for (const el of frag.querySelectorAll('.pdfLineNum')) el.remove()
    const parts = []
    const walk = node => {
      if (node.nodeType === 3) { parts.push(node.nodeValue || ''); return }
      if (node.nodeType !== 1) return
      if (node.classList?.contains('pdfLineNum')) return
      if (node.tagName === 'BR') { parts.push('\n'); return }
      for (const child of node.childNodes) walk(child)
      if (/^(DIV|P|LI)$/.test(node.tagName)) parts.push('\n')
    }
    walk(frag)
    const raw = parts.join('')
    if (raw.trim()) return cleanPdfSelection(raw)
  } catch { /* fall back to standard string */ }
  return cleanPdfSelection(selection.toString())
}

export function cleanPdfSelection(raw) {
  if (!raw) return ''
  let lines = String(raw).replace(/\r\n?/g, '\n').replace(/\u00ad/g, '').split('\n')

  // 1. Remove standalone numeric margin line-number lines when >= 2 ascend sequentially.
  const solo = []
  lines.forEach((line, idx) => {
    const m = line.match(/^\s*(\d{1,4})\s*$/)
    if (m) solo.push({ idx, num: Number(m[1]) })
  })
  if (isAscendingRun(solo)) {
    const drop = new Set(solo.map(x => x.idx))
    lines = lines.filter((_, idx) => !drop.has(idx))
  }

  // 2. Remove review line numbers glued to line ends (e.g. "multi-2", "sensor3", "adaptive4").
  const endGlued = []
  lines.forEach((line, idx) => {
    const m = line.match(/^(.+?)([A-Za-z]{2,}|[,;:.!?)\]\u2014\u2013-])(\d{1,4})\s*$/)
    if (m) endGlued.push({ idx, num: Number(m[3]), cleaned: m[1] + m[2] })
  })
  if (isAscendingRun(endGlued)) {
    for (const hit of endGlued) lines[hit.idx] = hit.cleaned
  }

  // 3. Remove review line numbers prefixed to line starts (e.g. "2 Edge multimedia...").
  const startGlued = []
  lines.forEach((line, idx) => {
    const m = line.match(/^\s*(\d{1,4})\s+([A-Za-z("\u201c].*)$/)
    if (m) startGlued.push({ idx, num: Number(m[1]), cleaned: m[2] })
  })
  if (isAscendingRun(startGlued)) {
    for (const hit of startGlued) lines[hit.idx] = hit.cleaned
  }

  // 4. Rejoin wrapped PDF lines into clean prose while preserving paragraph breaks.
  const paragraphs = []
  let current = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      if (current.length) { paragraphs.push(current); current = [] }
    } else {
      current.push(trimmed)
    }
  }
  if (current.length) paragraphs.push(current)

  return paragraphs.map(group => {
    let out = ''
    for (const part of group) {
      if (!out) { out = part; continue }
      if (/[A-Za-z]-$/.test(out) && /^[a-z]/.test(part)) {
        out = COMPOUND_PREFIX.test(out) ? out + part : out.slice(0, -1) + part
      } else if (/[\u4e00-\u9fff]$/.test(out) && /^[\u4e00-\u9fff]/.test(part)) {
        out += part
      } else {
        out += ' ' + part
      }
    }
    return out.replace(/[ \t]{2,}/g, ' ').trim()
  }).join('\n\n').slice(0, 5000)
}
