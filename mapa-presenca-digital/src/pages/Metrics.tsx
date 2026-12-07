import { useEffect, useMemo, useState } from 'react'
import { useCollection } from '../lib/data'
import { useAI } from '../lib/useAI'
import type { Metric, Pillar, Post } from '../lib/types'
import { MONTHS } from '../lib/utils'
import { Icon, PageHead, toast } from '../components/ui'

const FIELDS: { key: keyof Metric; label: string; hint?: string }[] = [
  { key: 'followers', label: 'Seguidores (total)', hint: 'no fim do mês' },
  { key: 'newFollowers', label: 'Novos seguidores' },
  { key: 'reach', label: 'Contas alcançadas' },
  { key: 'views', label: 'Visualizações' },
  { key: 'interactions', label: 'Interações', hint: 'curtidas, comentários, salvos…' },
  { key: 'profileVisits', label: 'Visitas ao perfil' },
  { key: 'linkClicks', label: 'Cliques no link' },
  { key: 'messages', label: 'Conversas no direct' },
]

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const shiftMonth = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number)
  return monthKey(new Date(y, m - 1 + n, 1))
}
const monthLabel = (key: string, short = false) => {
  const [y, m] = key.split('-').map(Number)
  return short ? MONTHS[m - 1].slice(0, 3) : `${MONTHS[m - 1]} ${y}`
}
const nf = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
export const fmtNum = (n: number) => (n >= 10000 ? nf.format(n) : n.toLocaleString('pt-BR'))
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : NaN)
const fmtPct = (v: number) => (Number.isFinite(v) ? `${v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 })}%` : '—')

export function useMetrics() {
  const metrics = useCollection<Metric>('metrics')
  const byMonth = useMemo(() => Object.fromEntries(metrics.items.map((m) => [m.month, m])) as Record<string, Metric>, [metrics.items])
  return { ...metrics, byMonth }
}

/** Variação em relação ao mês anterior. */
export function Delta({ now, before, suffix = '' }: { now?: number; before?: number; suffix?: string }) {
  if (!now || !before) return null
  const d = ((now - before) / before) * 100
  if (!Number.isFinite(d) || Math.abs(d) < 0.05) return <span className="delta">= igual{suffix}</span>
  return (
    <span className={`delta ${d > 0 ? 'up' : 'down'}`}>
      {d > 0 ? '▲' : '▼'} {Math.abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%{suffix}
    </span>
  )
}

export default function Metrics() {
  const { byMonth, add, update } = useMetrics()
  const posts = useCollection<Post>('posts').items
  const pillars = useCollection<Pillar>('pillars').items
  const [month, setMonth] = useState(() => monthKey(new Date()))
  const current = byMonth[month]
  const prev = byMonth[shiftMonth(month, -1)]
  const [form, setForm] = useState<Partial<Metric>>({})
  useEffect(() => setForm(current ?? {}), [month, current?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (patch: Partial<Metric>) => {
    if (current) await update(current.id, patch)
    else await add({ month, followers: 0, newFollowers: 0, reach: 0, views: 0, interactions: 0, profileVisits: 0, linkClicks: 0, messages: 0, notes: '', ...form, ...patch })
  }
  const num = (k: keyof Metric) => Number(form[k]) || 0
  const m = { reach: num('reach'), visits: num('profileVisits'), news: num('newFollowers'), messages: num('messages'), interactions: num('interactions') }

  // Conteúdos publicados no mês
  const monthPosts = posts.filter((p) => p.date?.startsWith(month))
  const published = monthPosts.filter((p) => p.status === 'publicado')
  const byFormat = Object.entries(
    published.reduce<Record<string, number>>((acc, p) => ((acc[p.format] = (acc[p.format] || 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1])

  // Funil de conteúdo: compara cada passagem com o mês anterior
  const steps = [
    { label: 'Alcance', value: m.reach },
    { label: 'Visitas ao perfil', value: m.visits },
    { label: 'Novos seguidores', value: m.news },
    { label: 'Conversas no direct', value: m.messages },
  ]
  const prevSteps = prev ? [prev.reach, prev.profileVisits, prev.newFollowers, prev.messages] : []
  const rates = steps.slice(1).map((s, i) => ({ from: steps[i].label, to: s.label, rate: pct(s.value, steps[i].value), before: prev ? pct(prevSteps[i + 1], prevSteps[i]) : NaN }))
  const drops = rates.map((r) => (Number.isFinite(r.rate) && Number.isFinite(r.before) ? r.rate - r.before : 0))
  const worst = drops.some((d) => d < 0) ? drops.indexOf(Math.min(...drops)) : -1

  return (
    <div className="page">
      <PageHead
        kicker="Análise"
        title="Seus números"
        text="Anote os números do Instagram uma vez por mês (em Painel profissional → Insights). O mapa mostra a evolução e onde o conteúdo está travando."
      />

      <div className="month-nav card">
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
          <Icon name="chevronL" />
        </button>
        <h2>{monthLabel(month)}</h2>
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Próximo mês">
          <Icon name="chevronR" />
        </button>
        <span className="muted small">{current ? 'Números salvos ✓' : 'Ainda sem números neste mês'}</span>
      </div>

      <section className="kpis">
        <Kpi label="Seguidores" value={num('followers')} extra={m.news ? `+${fmtNum(m.news)} novos` : undefined} delta={<Delta now={num('followers')} before={prev?.followers} />} />
        <Kpi label="Alcance" value={m.reach} delta={<Delta now={m.reach} before={prev?.reach} />} />
        <Kpi label="Visualizações" value={num('views')} delta={<Delta now={num('views')} before={prev?.views} />} />
        <Kpi
          label="Engajamento"
          text={fmtPct(pct(m.interactions, m.reach))}
          extra="interações ÷ alcance"
          delta={<Delta now={pct(m.interactions, m.reach)} before={prev ? pct(prev.interactions, prev.reach) : undefined} />}
        />
      </section>

      <div className="metrics-grid">
        <section className="card">
          <div className="section-head">
            <h2>Números de {monthLabel(month).split(' ')[0].toLowerCase()}</h2>
          </div>
          <div className="metric-form">
            {FIELDS.map((f) => (
              <label key={f.key} className="field">
                <span className="field-label">{f.label}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={(form[f.key] as number | undefined) ?? ''}
                  placeholder="0"
                  onChange={(e) => setForm((x) => ({ ...x, [f.key]: e.target.value === '' ? undefined : Number(e.target.value) }))}
                  onBlur={(e) => e.target.value !== '' && Number(e.target.value) !== (current?.[f.key] as number | undefined) && save({ [f.key]: Number(e.target.value) })}
                />
                {f.hint && <span className="field-hint">{f.hint}</span>}
              </label>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="section-head">
            <h2>Funil do conteúdo</h2>
            <span className="muted small">de quem viu até quem chamou</span>
          </div>
          <ol className="funnel">
            {steps.map((s, i) => (
              <li key={s.label}>
                <div className="funnel-bar" style={{ width: `${100 - i * 17}%` }}>
                  <span>{s.label}</span>
                  <strong>{s.value ? fmtNum(s.value) : '—'}</strong>
                </div>
                {i < rates.length && (
                  <p className={`funnel-rate ${worst === i ? 'warn' : ''}`}>
                    ↓ {fmtPct(rates[i].rate)}
                    {Number.isFinite(rates[i].before) && <span className="muted"> · mês passado {fmtPct(rates[i].before)}</span>}
                    {worst === i && <strong> · ⚠ maior queda</strong>}
                  </p>
                )}
              </li>
            ))}
          </ol>
          <p className="muted small mt">{funnelTip(worst)}</p>
        </section>
      </div>

      <FollowersChart byMonth={byMonth} month={month} />

      <div className="metrics-grid">
        <section className="card">
          <div className="section-head">
            <h2>Conteúdo do mês</h2>
            <span className="muted small">
              {published.length} publicado(s) de {monthPosts.length} planejado(s)
            </span>
          </div>
          {published.length ? (
            <ul className="mini-list">
              {byFormat.map(([f, n]) => (
                <li key={f}>
                  <span>{f}</span>
                  <strong>{n}</strong>
                </li>
              ))}
              {pillars.map((p) => {
                const n = published.filter((x) => x.pillarId === p.id).length
                return n ? (
                  <li key={p.id}>
                    <span>
                      <i className="dot" style={{ background: p.color }} /> {p.name}
                    </span>
                    <strong>{n}</strong>
                  </li>
                ) : null
              })}
            </ul>
          ) : (
            <p className="muted">Marque os conteúdos como "Publicado" no planejamento para cruzar com os números.</p>
          )}
          <label className="field mt">
            <span className="field-label">O que funcionou (e o que não funcionou) neste mês</span>
            <textarea
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => setForm((x) => ({ ...x, notes: e.target.value }))}
              onBlur={(e) => e.target.value !== (current?.notes ?? '') && save({ notes: e.target.value })}
              placeholder="Ex.: o carrossel de mitos teve o dobro de salvamentos…"
            />
          </label>
        </section>
        <AIAnalysis month={month} form={form} prev={prev} published={published} />
      </div>
    </div>
  )
}

function funnelTip(worst: number) {
  if (worst === 0) return 'Menos gente foi do conteúdo para o perfil: teste ganchos que despertem curiosidade sobre você e chame para o perfil nas legendas.'
  if (worst === 1) return 'Quem visitou o perfil seguiu menos: revise bio, destaques e os 9 primeiros posts. Eles precisam dizer em 3 segundos o que você entrega.'
  if (worst === 2) return 'Menos seguidores chamaram no direct: use mais chamadas para conversa ("me manda X no direct") e conteúdos de desejo e venda.'
  return 'Preencha os números de dois meses seguidos para o mapa apontar onde o funil travou.'
}

function Kpi({ label, value, text, extra, delta }: { label: string; value?: number; text?: string; extra?: string; delta?: React.ReactNode }) {
  return (
    <div className="card kpi">
      <span className="stat-label">{label}</span>
      <strong>{text ?? (value ? fmtNum(value) : '—')}</strong>
      <span className="kpi-foot">
        {delta}
        {extra && <small className="muted">{extra}</small>}
      </span>
    </div>
  )
}

/** Barras de seguidores nos últimos 6 meses (uma série: o título nomeia, sem legenda). */
function FollowersChart({ byMonth, month }: { byMonth: Record<string, Metric>; month: string }) {
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5))
  const values = months.map((k) => byMonth[k]?.followers || 0)
  const max = Math.max(...values)
  if (!max) return null
  const H = 160
  return (
    <section className="card">
      <div className="section-head">
        <h2>Seguidores nos últimos 6 meses</h2>
      </div>
      <div className="bars" role="img" aria-label={months.map((k, i) => `${monthLabel(k)}: ${values[i] || 'sem dado'}`).join('; ')}>
        {months.map((k, i) => (
          <div key={k} className={`bar-col ${k === month ? 'current' : ''}`} tabIndex={0}>
            <span className="bar-tip">
              {monthLabel(k)}
              <strong>{values[i] ? values[i].toLocaleString('pt-BR') : 'sem dado'}</strong>
            </span>
            {k === month && values[i] > 0 && <span className="bar-label">{fmtNum(values[i])}</span>}
            <i style={{ height: values[i] ? Math.max(4, (values[i] / max) * H) : 0 }} />
            <small>{monthLabel(k, true)}</small>
          </div>
        ))}
      </div>
      <details className="table-view">
        <summary>Ver em tabela</summary>
        <table>
          <tbody>
            {months.map((k, i) => (
              <tr key={k}>
                <td>{monthLabel(k)}</td>
                <td>{values[i] ? values[i].toLocaleString('pt-BR') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

function AIAnalysis({ month, form, prev, published }: { month: string; form: Partial<Metric>; prev?: Metric; published: Post[] }) {
  const ai = useAI()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    setText('')
    const line = (m: Partial<Metric>) => FIELDS.map((f) => `${f.label}: ${m[f.key] ?? 'não informado'}`).join('; ')
    try {
      const out = await ai.run(
        `Analise os números do Instagram de ${monthLabel(month)}.\nEste mês: ${line(form)}.\n${prev ? `Mês anterior: ${line(prev)}.` : 'Sem dados do mês anterior.'}\nConteúdos publicados: ${published.map((p) => `${p.title} (${p.format})`).join('; ') || 'nenhum marcado'}.\nAnotações da cliente: ${form.notes || '—'}.\n\nResponda em 3 partes curtas: "O que os números dizem", "O que manter" e "3 ações para o próximo mês". Sem jargão.`,
        setText,
      )
      setText(out)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'A IA não respondeu.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="card">
      <div className="section-head">
        <h2>Leitura da IA</h2>
      </div>
      {text ? <div className="ai-text">{text}</div> : <p className="muted">A IA lê seus números junto com sua linha editorial e sugere o que fazer no próximo mês.</p>}
      <button className="btn btn-ai mt" onClick={run} disabled={busy || !ai.ready} title={ai.ready ? '' : 'Conecte uma IA na aba Conectores'}>
        <Icon name="sparkle" size={16} /> {busy ? 'Analisando…' : text ? 'Analisar de novo' : 'Analisar meu mês'}
      </button>
    </section>
  )
}
