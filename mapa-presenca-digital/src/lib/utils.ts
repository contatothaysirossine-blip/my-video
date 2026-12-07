const pad = (n: number) => String(n).padStart(2, '0')

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => toISO(new Date())
export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (d: Date, n: number) => {
  const c = new Date(d)
  c.setDate(c.getDate() + n)
  return c
}
/** Segunda-feira da semana da data */
export const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7))

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' }) =>
  iso ? fromISO(iso).toLocaleDateString('pt-BR', opts).replace('.', '') : 'Sem data'

export const fmtLong = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

export const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

export const WEEKDAY_IDS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab']

export const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export const domainOf = (url: string) => {
  try {
    return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
export const normalizeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`)

export const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Link para criar o evento direto no Google Agenda (lembrete no celular). */
export const googleCalendarLink = (title: string, date: string, time: string, details = '') => {
  const start = fromISO(date)
  const [h, m] = (time || '09:00').split(':').map(Number)
  start.setHours(h, m)
  const end = new Date(start.getTime() + 30 * 60000)
  const f = (d: Date) => `${toISO(d).replace(/-/g, '')}T${pad(d.getHours())}${pad(d.getMinutes())}00`
  const params = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${f(start)}/${f(end)}`, details })
  return `https://calendar.google.com/calendar/render?${params}`
}

export const matches = (q: string, ...fields: (string | undefined)[]) => {
  if (!q.trim()) return true
  const n = q.toLowerCase()
  return fields.some((f) => f?.toLowerCase().includes(n))
}

/** Reduz e comprime a imagem no próprio aparelho (a capa fica leve e não precisa de Storage). */
export async function compressImage(file: File, maxSide: number, maxBytes = 650_000): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Não foi possível ler essa imagem.'))
      i.src = url
    })
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    let quality = 0.85
    let data = canvas.toDataURL('image/jpeg', quality)
    while (data.length > maxBytes && quality > 0.4) {
      quality -= 0.1
      data = canvas.toDataURL('image/jpeg', quality)
    }
    return data
  } finally {
    URL.revokeObjectURL(url)
  }
}
