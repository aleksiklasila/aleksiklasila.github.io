// Text with its web addresses made into links.
const ADDRESS = /(?:https?:\/\/|www\.)[^\s<>"“”]+/gi
export function address(found) {
  // The full stop belongs to the sentence, and so does a bracket never opened.
  let s = found
  for (;;) {
    const end = s.at(-1), open = { ')': '(', ']': '[', '}': '{' }[end]
    if (/[.,;:!?'’*_~]/.test(end) || open && s.split(end).length > s.split(open).length) s = s.slice(0, -1)
    else break
  }
  try {
    const u = new URL(/^www\./i.test(s) ? 'https://' + s : s)
    // https://bank.com@other.com leads to other.com. That stays plain text.
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !/[.:]|^localhost$/.test(u.hostname)) return
    return { text: s, href: u.href }
  } catch { /* not an address */ }
}
export function words(text) {
  const out = document.createDocumentFragment()
  let at = 0
  for (const m of text.matchAll(ADDRESS)) {
    if (m.index && /[\p{L}\p{N}@/]/u.test(text[m.index - 1])) continue
    const a = address(m[0])
    if (!a) continue
    const link = document.createElement('a')
    link.href = a.href
    link.title = a.href
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.dir = 'ltr'
    link.textContent = a.text
    out.append(text.slice(at, m.index), link)
    at = m.index + a.text.length
  }
  out.append(text.slice(at))
  return out
}
