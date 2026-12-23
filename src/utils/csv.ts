export function csvCell(value: string | number | null | undefined): string {
  const original = value == null ? '' : String(value)
  const safe = /^[\s]*[=+@\-\t\r]/.test(original) ? `'${original}` : original
  return `"${safe.replaceAll('"', '""')}"`
}

export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): void {
  try {
    const blob = new Blob([`\uFEFF${toCsv(headers, rows)}`], { type: 'text/csv;charset=utf-8' })
    const objectUrl = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = filename
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(objectUrl)
    window.dispatchEvent(
      new CustomEvent('forexpulse:action-feedback', {
        detail: `CSV exported to this device: ${filename}. Share the file yourself if needed.`,
      }),
    )
  } catch {
    window.dispatchEvent(
      new CustomEvent('forexpulse:action-feedback', {
        detail: 'CSV export failed. Check browser download permissions and try again.',
      }),
    )
  }
}
