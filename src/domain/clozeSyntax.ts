/** Parse markers once for both note editing and validation of stored notes. */
export function parseCloze(text: string) {
  const pattern = /\[\[([^\[\]]+)\]\]|\[\[|\]\]/g
  const markers: { answer: string; start: number; end: number }[] = []
  for (const match of text.matchAll(pattern)) {
    const answer = match[1]?.trim()
    if (!answer) return null
    markers.push({ answer, start: match.index, end: match.index + match[0].length })
  }
  return markers.length ? markers : null
}
