import { useMemo, useState, useEffect } from 'react'
import useFetch from './hooks/useFetch'
import useStream from './hooks/useStream'
import Sequencia from './Sequencia'

/* ══════════════════════════════════════════════════════════════════
   DATABRIDGE — sequenciamento
   A hélice é o histórico: cada degrau, uma travessia real.
   As rotinas são os genes; o diário, a transcrição completa.
   ══════════════════════════════════════════════════════════════════ */

/* ── paleta ── */
const C = {
  bg:     '#0a0a0a',
  panel:  '#101010',
  border: '#1c1c1b',
  dim:    '#555',
  muted:  '#83817b',
  ink:    '#e8e6e1',
  green:  '#28c840',
  amber:  '#ffbd2e',
  red:    '#ff5f57',
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400&family=JetBrains+Mono:wght@300;400&display=swap');
* { margin:0; padding:0; box-sizing:border-box; }
body { background:${C.bg}; color:${C.ink}; font-family:'Space Grotesk',system-ui,sans-serif; font-weight:300; -webkit-font-smoothing:antialiased; }
button { cursor:pointer; background:none; border:none; color:inherit; font:inherit; }

.linha-log { transition: background 0.4s ease, box-shadow 0.4s ease; }
.linha-log:hover { background: #131312; }
.linha-log.clicavel { cursor: pointer; }
.linha-log.destaque { background: #131312; box-shadow: inset 2px 0 0 ${C.amber}; }

.gene-barra { transition: width 0.8s ease; }

@media (max-width: 900px) {
  .hero-grid { grid-template-columns: 1fr !important; }
}
`

/* ── helpers ── */
const mono  = { fontFamily: "'JetBrains Mono', monospace" }
const fmt   = n => Number(n ?? 0).toLocaleString('pt-BR')
const pct   = x => (x * 100).toFixed(1).replace('.', ',') + '%'
const fmtDt = s => s ? new Date(s).toLocaleString('pt-BR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '—'
const elapsed = (start, end) => {
  if (!start || !end) return '—'
  const s = Math.floor((new Date(end) - new Date(start)) / 1000)
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}
const statusColor = s => s === 'DONE' ? C.green : s === 'FAILED' ? C.red : C.amber
const statusLabel = s => s === 'DONE' ? 'concluída' : s === 'FAILED' ? 'falhou' : s === 'RUNNING' ? 'em travessia' : (s ?? '—').toLowerCase()

/* ── modo demo: abra com ?demo para ver o layout sem backend ── */
const DEMO = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('demo')
const mkRun = (id, routine, status, inserted, skipped, dia, hora, dur, errorMsg = null) => ({
  id, routine, status, inserted, skipped,
  startedAt: `2026-07-0${dia}T${hora}:00`,
  finishedAt: status === 'RUNNING' ? null : `2026-07-0${dia}T${hora.slice(0,3)}${String(Number(hora.slice(3)) + dur).padStart(2,'0')}:00`,
  errorMsg,
})
const MOCK = {
  '/api/stats': { totalRuns: 87, successRuns: 81, failedRuns: 4, totalInserted: 1284503, lastRunStatus: 'RUNNING' },
  '/api/volume': [
    { routine: 'pessoas',    totalInserted: 412030 },
    { routine: 'cargos',     totalInserted:  38420 },
    { routine: 'lotacoes',   totalInserted:  91277 },
    { routine: 'eventos',    totalInserted: 505111 },
    { routine: 'fichas',     totalInserted: 164882 },
    { routine: 'historicos', totalInserted:  72783 },
  ],
  '/api/runs': {
    total: 87,
    data: [
      mkRun(87, 'eventos',    'RUNNING', 31877, 4,   8, '10:02', 0),
      mkRun(86, 'fichas',     'DONE',    16488, 0,   8, '08:51', 6),
      mkRun(85, 'lotacoes',   'FAILED',  4102,  33,  7, '23:02', 2, 'FK violation: lotacao_id=442 não encontrado no destino (el_rhfolha.lotacao) — checkpoint salvo na página 41, retomável'),
      mkRun(84, 'pessoas',    'DONE',    41203, 208, 7, '21:30', 14),
      mkRun(83, 'historicos', 'DONE',    7278,  0,   7, '20:10', 2),
      mkRun(82, 'cargos',     'DONE',    3842,  1,   7, '19:44', 1),
      mkRun(81, 'eventos',    'DONE',    50511, 12,  7, '18:12', 8),
      mkRun(80, 'fichas',     'DONE',    16490, 3,   6, '22:03', 6),
      mkRun(79, 'pessoas',    'FAILED',  102,   0,   6, '21:12', 1, 'Conexão perdida com a origem (EL_DESKTOP_SQL) durante a página 2 — retomável do checkpoint'),
      mkRun(78, 'pessoas',    'DONE',    41101, 190, 6, '20:30', 13),
      mkRun(77, 'lotacoes',   'DONE',    9127,  0,   6, '19:02', 3),
      mkRun(76, 'eventos',    'DONE',    50490, 9,   6, '17:45', 8),
      mkRun(75, 'historicos', 'DONE',    7280,  2,   5, '23:10', 2),
      mkRun(74, 'cargos',     'DONE',    3841,  0,   5, '22:41', 1),
    ],
  },
}
const useData = (url, deps = []) => {
  const live = useFetch(DEMO ? null : url, deps)
  if (!DEMO) return live
  const key = url.split('?')[0]
  return { data: MOCK[key], loading: false, error: null }
}

/* ── relógio da estação ── */
function Relogio() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <span style={{ ...mono, fontSize: 11, color: C.muted, letterSpacing: '0.1em' }}>
      {now.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
      <span style={{ color: C.dim }}> BRT</span>
    </span>
  )
}

/* ── cabeçalho ── */
function Header({ lastStatus }) {
  return (
    <header style={{
      display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
      gap: 16, flexWrap: 'wrap',
      paddingBottom: 18, borderBottom: `1px solid ${C.border}`, marginBottom: 40,
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
        <h1 style={{ fontSize: 20, fontWeight: 300, letterSpacing: '0.02em' }}>DataBridge</h1>
        <span style={{ ...mono, fontSize: 10, letterSpacing: '0.34em', textTransform: 'uppercase', color: C.dim }}>
          sequenciamento · legado → postgres
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <span style={{
            width: 7, height: 7, borderRadius: '50%',
            background: statusColor(lastStatus),
            boxShadow: `0 0 8px ${statusColor(lastStatus)}66`,
          }} />
          <span style={{ ...mono, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: C.muted }}>
            última {statusLabel(lastStatus)}
          </span>
        </span>
        <Relogio />
        {DEMO && (
          <span style={{ ...mono, fontSize: 9, letterSpacing: '0.22em', textTransform: 'uppercase', color: C.amber, border: `1px solid ${C.amber}44`, padding: '3px 8px', borderRadius: 3 }}>
            demonstração
          </span>
        )}
      </div>
    </header>
  )
}

/* ── genes: volume por rotina, barras de arame ── */
function Genes({ volume }) {
  const vols = volume ?? []
  const total = vols.reduce((a, v) => a + (v.totalInserted || 0), 0) || 1
  const max = Math.max(...vols.map(v => v.totalInserted || 0), 1)
  return (
    <section>
      <div style={{ ...mono, fontSize: 10, letterSpacing: '0.34em', textTransform: 'uppercase', color: C.dim, paddingBottom: 12, borderBottom: `1px solid ${C.border}`, marginBottom: 16 }}>
        Genes · volume por rotina
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {vols.map(v => (
          <div key={v.routine} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 130px', gap: 12, alignItems: 'center' }}>
            <span style={{ ...mono, fontSize: 11, color: C.ink }}>{v.routine}</span>
            <span style={{ height: 8, border: `1px solid ${C.border}`, position: 'relative' }}>
              <span className="gene-barra" style={{
                position: 'absolute', inset: 1,
                width: `${(v.totalInserted / max) * 100}%`,
                background: `repeating-linear-gradient(90deg, ${C.muted} 0 3px, transparent 3px 6px)`,
                opacity: 0.7,
              }} />
            </span>
            <span style={{ ...mono, fontSize: 10, color: C.muted, textAlign: 'right' }}>
              {fmt(v.totalInserted)} <span style={{ color: C.dim }}>· {pct(v.totalInserted / total)}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ── placas de contagem ── */
function Placas({ s, loading }) {
  const itens = [
    { label: 'travessias',  value: fmt(s.totalRuns) },
    { label: 'concluídas',  value: fmt(s.successRuns), accent: C.green },
    { label: 'falhas',      value: fmt(s.failedRuns),  accent: s.failedRuns > 0 ? C.red : C.dim },
    { label: 'última',      value: statusLabel(s.lastRunStatus), accent: statusColor(s.lastRunStatus) },
  ]
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
      borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`,
    }}>
      {itens.map((it, i) => (
        <div key={it.label} style={{
          padding: '16px 18px',
          borderLeft: i > 0 ? `1px solid ${C.border}` : 'none',
          display: 'flex', flexDirection: 'column', gap: 6,
        }}>
          <span style={{ ...mono, fontSize: 9, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.dim }}>
            {it.label}
          </span>
          <span style={{ fontSize: 20, fontWeight: 300, color: it.accent || C.ink, letterSpacing: '-0.01em' }}>
            {loading ? '—' : it.value}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ── diário de travessias ── */
function Diario({ page, setPage, tick = 0, destaque, setDestaque }) {
  const limit = 15
  const { data, loading, error } = useData(`/api/runs?limit=${limit}&offset=${page * limit}`, [page, tick])
  const [aberto, setAberto] = useState(null)
  const runs  = data?.data  ?? []
  const total = data?.total ?? 0
  const pages = Math.max(Math.ceil(total / limit), 1)

  // um clique na hélice abre a linha correspondente
  useEffect(() => {
    if (destaque != null) setAberto(destaque)
  }, [destaque])

  return (
    <section id="diario">
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
        paddingBottom: 14, borderBottom: `1px solid ${C.border}`, marginBottom: 4,
      }}>
        <span style={{ ...mono, fontSize: 10, letterSpacing: '0.34em', textTransform: 'uppercase', color: C.dim }}>
          Transcrição · diário de travessias
        </span>
        <span style={{ ...mono, fontSize: 10, color: C.dim }}>{fmt(total)} registradas</span>
      </div>

      {loading && <p style={{ ...mono, fontSize: 12, color: C.dim, padding: '20px 0' }}>carregando…</p>}
      {error && !loading && (
        <p style={{ ...mono, fontSize: 12, color: C.muted, padding: '20px 0', lineHeight: 1.8 }}>
          o backend não respondeu em /api/runs.<br />
          inicie a API — ou abra esta página com <span style={{ color: C.amber }}>?demo</span> para ver o layout com dados de exemplo.
        </p>
      )}

      {!loading && !error && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', ...mono, fontSize: 12 }}>
            <thead>
              <tr style={{ color: C.dim, letterSpacing: '0.15em', textTransform: 'uppercase', fontSize: 9 }}>
                {['nº', 'rotina', 'situação', 'inseridos', 'ignorados', 'início', 'duração'].map(h => (
                  <th key={h} style={{ textAlign: h === 'inseridos' || h === 'ignorados' ? 'right' : 'left', padding: '14px 16px 10px 0', fontWeight: 400 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {runs.map(r => (
                <RowGroup key={r.id} r={r}
                          emDestaque={destaque === r.id}
                          expandido={aberto === r.id}
                          onToggle={() => { setAberto(aberto === r.id ? null : r.id); setDestaque?.(null) }} />
              ))}
            </tbody>
          </table>

          {pages > 1 && (
            <div style={{ display: 'flex', gap: 16, marginTop: 22, alignItems: 'center', ...mono, fontSize: 11 }}>
              <button onClick={() => setPage(Math.max(page - 1, 0))} disabled={page === 0}
                      style={{ color: page === 0 ? C.dim : C.ink, letterSpacing: '0.1em' }}>← anterior</button>
              <span style={{ color: C.dim, letterSpacing: '0.2em' }}>folha {page + 1} / {pages}</span>
              <button onClick={() => setPage(Math.min(page + 1, pages - 1))} disabled={page === pages - 1}
                      style={{ color: page === pages - 1 ? C.dim : C.ink, letterSpacing: '0.1em' }}>próxima →</button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function RowGroup({ r, emDestaque, expandido, onToggle }) {
  const comErro = !!r.errorMsg
  return (
    <>
      <tr className={`linha-log ${comErro ? 'clicavel' : ''} ${emDestaque ? 'destaque' : ''}`}
          style={{ borderTop: `1px solid ${C.border}` }}
          onClick={comErro ? onToggle : undefined}
          title={comErro ? 'clique para ver o erro' : undefined}>
        <td style={{ padding: '12px 16px 12px 0', color: C.dim }}>{String(r.id).padStart(3, '0')}</td>
        <td style={{ padding: '12px 16px 12px 0', color: C.ink }}>{r.routine}</td>
        <td style={{ padding: '12px 16px 12px 0' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor(r.status) }} />
            <span style={{ color: statusColor(r.status), fontSize: 11 }}>{statusLabel(r.status)}</span>
            {comErro && <span style={{ color: C.dim, fontSize: 10 }}>{expandido ? '▾' : '▸'}</span>}
          </span>
        </td>
        <td style={{ padding: '12px 16px 12px 0', color: C.ink, textAlign: 'right' }}>{fmt(r.inserted)}</td>
        <td style={{ padding: '12px 16px 12px 0', color: r.skipped > 0 ? C.amber : C.dim, textAlign: 'right' }}>{fmt(r.skipped)}</td>
        <td style={{ padding: '12px 16px 12px 0', color: C.muted }}>{fmtDt(r.startedAt)}</td>
        <td style={{ padding: '12px 0', color: C.muted }}>{elapsed(r.startedAt, r.finishedAt)}</td>
      </tr>
      {expandido && comErro && (
        <tr>
          <td colSpan={7} style={{ padding: '0 0 16px 34px' }}>
            <div style={{
              borderLeft: `2px solid ${C.red}55`, padding: '10px 16px',
              color: C.red, fontSize: 11, lineHeight: 1.7, opacity: 0.9,
              fontFamily: "'JetBrains Mono', monospace",
            }}>
              {r.errorMsg}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

/* ── App ── */
export default function App() {
  const tick = useStream(!DEMO)
  const { data: stats,  loading: statsLoading } = useData('/api/stats', [tick])
  const { data: volume }                        = useData('/api/volume', [tick])
  const { data: recentes }                      = useData('/api/runs?limit=24&offset=0', [tick])
  const [page, setPage]         = useState(0)
  const [destaque, setDestaque] = useState(null)
  const s = stats ?? {}

  const aoSelecionar = run => {
    setPage(0)                       // travessias recentes vivem na folha 1
    setDestaque(run.id)
    document.getElementById('diario')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: '100vh', padding: '32px 40px 64px', maxWidth: 1100, margin: '0 auto' }}>
        <Header lastStatus={s.lastRunStatus} />

        {/* hero: a hélice à esquerda, a leitura do genoma à direita */}
        <div className="hero-grid" style={{
          display: 'grid', gridTemplateColumns: 'minmax(320px, 440px) 1fr',
          gap: 48, alignItems: 'start', marginBottom: 56,
        }}>
          <Sequencia runs={recentes?.data} onSelect={aoSelecionar} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
            <div>
              <div style={{ fontSize: 'clamp(34px, 5vw, 56px)', fontWeight: 300, letterSpacing: '-0.03em', lineHeight: 1 }}>
                {statsLoading ? '—' : fmt(s.totalInserted)}
              </div>
              <div style={{ ...mono, fontSize: 10, letterSpacing: '0.4em', textTransform: 'uppercase', color: C.dim, marginTop: 10 }}>
                registros sequenciados · legado → el_rhfolha
              </div>
            </div>
            <Placas s={s} loading={statsLoading} />
            <Genes volume={volume} />
          </div>
        </div>

        <Diario page={page} setPage={setPage} tick={tick} destaque={destaque} setDestaque={setDestaque} />

        <footer style={{
          marginTop: 72, paddingTop: 18, borderTop: `1px solid ${C.border}`,
          display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
          ...mono, fontSize: 9, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.dim,
        }}>
          <span>DataBridge</span>
          <span>nenhum registro deixado para trás</span>
        </footer>
      </div>
    </>
  )
}
