import { useState } from 'react'
import type { PuntoSerie } from '../../core/tests/estadistica'

export interface SerieGrafica {
  nombre: string
  clase: 's1' | 's2'
  marcador: 'circulo' | 'cuadrado'
  puntos: PuntoSerie[]
}

interface Props {
  titulo: string
  unidad: string
  series: SerieGrafica[]
  referencia?: { valor: number; texto: string } | null
}

const W = 340
const H = 210
const M = { l: 40, r: 14, t: 14, b: 30 }

/** Escala con marcas redondas (1, 2, 5, 10…) que incluye todos los valores. */
export function escalaBonita(min: number, max: number): { y0: number; y1: number; ticks: number[] } {
  const rango = Math.max(max - min, 4)
  const bruto = rango / 4
  const pot = Math.pow(10, Math.floor(Math.log10(bruto)))
  const paso = [1, 2, 5, 10].map((k) => k * pot).find((p) => p >= bruto) ?? 10 * pot
  const y0 = Math.floor(min / paso) * paso - (min % paso === 0 ? paso : 0)
  const y1 = Math.ceil(max / paso) * paso + (max % paso === 0 ? paso : 0)
  const ticks: number[] = []
  for (let v = y0; v <= y1 + paso / 2; v += paso) ticks.push(Math.round(v * 100) / 100)
  return { y0, y1: ticks[ticks.length - 1], ticks }
}

const fmtEje = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })

const fecha = (t: number) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })

/**
 * Evolución de un test con izquierda y derecha. Dos series: azul/círculo y naranja/cuadrado
 * (no depende solo del color), con leyenda y vista de tabla. Toca un punto para ver su valor.
 */
export function Grafica({ titulo, unidad, series, referencia }: Props) {
  const [sel, setSel] = useState<{ s: number; i: number } | null>(null)
  const [tabla, setTabla] = useState(false)
  const todos = series.flatMap((s) => s.puntos)
  if (todos.length === 0) return <p className="sub">Aún no hay datos de «{titulo}».</p>

  const xs = todos.map((p) => p.fecha)
  let x0 = Math.min(...xs)
  let x1 = Math.max(...xs)
  if (x0 === x1) {
    x0 -= 7 * 86_400_000
    x1 += 7 * 86_400_000
  }
  const vals = todos.map((p) => p.valor).concat(referencia ? [referencia.valor] : [])
  const { y0, y1, ticks } = escalaBonita(Math.min(...vals), Math.max(...vals))
  const X = (t: number) => M.l + ((t - x0) / (x1 - x0)) * (W - M.l - M.r)
  const Y = (v: number) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b)

  const fechas = [...new Set(todos.map((p) => p.fecha))].sort((a, b) => a - b)

  return (
    <div className="grafica">
      <div className="row sb">
        <b>{titulo}</b>
        <button className="btn sm" onClick={() => setTabla(!tabla)}>{tabla ? 'Ver gráfica' : 'Ver tabla'}</button>
      </div>
      <div className="leyenda">
        {series.map((s) => (
          <span key={s.nombre} className="ley">
            <svg width="16" height="12" aria-hidden="true">
              <line x1="0" y1="6" x2="16" y2="6" className={`ln ${s.clase}`} />
              {s.marcador === 'circulo' ? <circle cx="8" cy="6" r="4" className={`mk ${s.clase}`} /> : <rect x="4" y="2" width="8" height="8" className={`mk ${s.clase}`} />}
            </svg>
            {s.nombre}
          </span>
        ))}
        {referencia && <span className="ley"><svg width="16" height="12" aria-hidden="true"><line x1="0" y1="6" x2="16" y2="6" className="ref" /></svg>{referencia.texto}</span>}
      </div>

      {!tabla ? (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Evolución de ${titulo}`} style={{ width: '100%' }}>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className="grid" />
              <text x={M.l - 6} y={Y(t) + 4} textAnchor="end" className="eje">{fmtEje(t)}</text>
            </g>
          ))}
          <line x1={M.l} x2={W - M.r} y1={H - M.b} y2={H - M.b} className="base" />
          {fechas.length > 0 && [fechas[0], fechas[fechas.length - 1]].filter((v, i, a) => a.indexOf(v) === i).map((f) => (
            <text key={f} x={X(f)} y={H - 10} textAnchor={f === fechas[0] && fechas.length > 1 ? 'start' : 'end'} className="eje">{fecha(f)}</text>
          ))}
          {referencia && (
            <line x1={M.l} x2={W - M.r} y1={Y(referencia.valor)} y2={Y(referencia.valor)} className="ref" />
          )}
          {series.map((s, si) => {
            const p = [...s.puntos].sort((a, b) => a.fecha - b.fecha)
            return (
              <g key={s.nombre}>
                <polyline fill="none" className={`ln ${s.clase}`} points={p.map((q) => `${X(q.fecha)},${Y(q.valor)}`).join(' ')} />
                {p.map((q, i) => {
                  const on = sel?.s === si && sel.i === i
                  return (
                    <g key={q.fecha} onClick={() => setSel(on ? null : { s: si, i })} style={{ cursor: 'pointer' }}>
                      <circle cx={X(q.fecha)} cy={Y(q.valor)} r="16" fill="transparent" />
                      {s.marcador === 'circulo' ? (
                        <circle cx={X(q.fecha)} cy={Y(q.valor)} r={on ? 6 : 4.5} className={`mk ${s.clase}`} />
                      ) : (
                        <rect x={X(q.fecha) - (on ? 5.5 : 4)} y={Y(q.valor) - (on ? 5.5 : 4)} width={on ? 11 : 8} height={on ? 11 : 8} className={`mk ${s.clase}`} />
                      )}
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      ) : (
        <table className="tabla">
          <thead>
            <tr><th>Fecha</th>{series.map((s) => <th key={s.nombre}>{s.nombre}</th>)}</tr>
          </thead>
          <tbody>
            {fechas.map((f) => (
              <tr key={f}>
                <td>{fecha(f)}</td>
                {series.map((s) => {
                  const p = s.puntos.find((q) => q.fecha === f)
                  return <td key={s.nombre}>{p ? `${fmtEje(p.valor)}${unidad}` : '—'}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!tabla && sel && (() => {
        const s = series[sel.s]
        const p = [...s.puntos].sort((a, b) => a.fecha - b.fecha)[sel.i]
        return p ? <p className="sub" style={{ textAlign: 'center' }}>{s.nombre}: <b>{fmtEje(p.valor)}{unidad}</b> · {fecha(p.fecha)}</p> : null
      })()}
    </div>
  )
}
