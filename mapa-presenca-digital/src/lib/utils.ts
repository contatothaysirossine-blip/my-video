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
