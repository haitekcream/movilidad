import { useMemo, useState } from 'react'
import { referenciaEfectiva, testPorId, type MedicionDef } from '../../core/tests/bateria'
import { diferenciaLados, margenDe, resumenSerie, type Margenes } from '../../core/tests/estadistica'
import {
  historialSerie,
  sumaChecklist,
  valorDeIntentos,
  type Condiciones,
  type LecturaSerie,
  type ResultadoTest,
} from '../../core/tests/resultados'
import { db, guardarAjuste, nuevoId } from '../../data/db'
import { useAjustes, useResultadosTest } from '../../data/hooks'
import type { Nav } from '../App'
import { DibujoTest } from './DibujoTest'
import { Grafica, type SerieGrafica } from './Grafica'
import { Medidor } from './Medidor'

export interface Lote {
  id: string
  cond: Condiciones
  orden: string[]
}

export function condicionesPorDefecto(): Condiciones {
  const h = new Date().getHours()
  const horaAprox = h < 12 ? 'mañana' : h < 16 ? 'mediodía' : h < 21 ? 'tarde' : 'noche'
  return { horaAprox, calentamiento: false, descalzo: true, nota: '' }
}

const num = (s: string): number | null => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const f = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })
const signo = (n: number) => (n > 0 ? `+${f(n)}` : f(n))

function textoCambio(delta: number, ruido: boolean, unidad: string, margen: number, vs: string): string {
  if (ruido) return `${signo(delta)}${unidad} ${vs}: dentro del error de medida (±${f(margen)}${unidad}), sin cambio real.`
  return `${signo(delta)}${unidad} ${vs}: mayor que el error de medida (±${f(margen)}${unidad}).`
}

/** Clave del grupo de gráficas: la medición sin el lado ("izq_int" -> "int"). */
const grupoDe = (m: MedicionDef) => m.id.replace(/^(izq|der)_?/, '')

export function TestDetalle({ id, lote, nav }: { id: string; lote?: Lote; nav: Nav }) {
  const test = testPorId(id)
  const ajustes = useAjustes()
  const resultados = useResultadosTest()
  const [lecturas, setLecturas] = useState<Record<string, LecturaSerie>>({})
  const [manual, setManual] = useState<Record<string, string>>({})
  const [puntos, setPuntos] = useState<Record<string, 0 | 1 | 2>>({})
  const [cond, setCond] = useState<Condiciones>(lote?.cond ?? condicionesPorDefecto())
  const [nota, setNota] = useState('')
  const [medidor, setMedidor] = useState<MedicionDef | null>(null)
  const [dolor, setDolor] = useState(false)
  const [videos, setVideos] = useState<{ frente?: File; perfil?: File }>({})
  const [guardando, setGuardando] = useState(false)

  const margenes: Margenes = { margenCm: ajustes.margenCm, margenGrados: ajustes.margenGrados }
  const hist = useMemo(() => resultados ?? [], [resultados])

  if (!test) return <div><button className="btn" onClick={() => nav.tab('tests')}>Volver</button><p>Test no encontrado.</p></div>

  const idxLote = lote ? lote.orden.indexOf(test.id) : -1
  const siguiente = lote && idxLote >= 0 ? lote.orden[idxLote + 1] : undefined

  function siguientePaso() {
    if (lote && siguiente) nav.ir({ t: 'test', id: siguiente, lote })
    else nav.tab('tests')
  }

  function valorActual(m: MedicionDef): number | null {
    const l = lecturas[m.id]
    return l && !l.dolor ? l.valor : null
  }

  function fijarManual(m: MedicionDef, texto: string) {
    setManual({ ...manual, [m.id]: texto })
    const n = num(texto)
    setLecturas((prev) => {
      const sig = { ...prev }
      if (n === null) delete sig[m.id]
      else sig[m.id] = { intentos: [n], valor: n, metodo: 'manual' }
      return sig
    })
  }

  async function guardar(conDolor = false) {
    if (!test) return
    setGuardando(true)
    const l: Record<string, LecturaSerie> = { ...lecturas }
    if (conDolor) {
      for (const m of test.mediciones) if (!l[m.id]) l[m.id] = { intentos: [], valor: null, metodo: 'manual', dolor: true }
    }
    const res: ResultadoTest = {
      id: nuevoId(),
      bateriaId: lote?.id ?? null,
      fecha: Date.now(),
      testId: test.id,
      lecturas: l,
      puntos: test.items ? puntos : undefined,
      condiciones: cond,
      nota: nota.trim() || undefined,
    }
    await db.resultados_test.put(res)
    for (const [vista, file] of Object.entries(videos) as ['frente' | 'perfil', File | undefined][]) {
      if (file) await db.videos_test.put({ id: nuevoId(), resultadoId: res.id, vista, blob: file })
    }
    setGuardando(false)
    if (conDolor) setDolor(true)
    else siguientePaso()
  }

  const hayAlgo = Object.keys(lecturas).length > 0 || (test.items ? Object.keys(puntos).length > 0 : false)
  const medsGrupo = (clave: string) => test.mediciones.filter((m) => grupoDe(m) === clave)
  const grupos = [...new Set(test.mediciones.map(grupoDe))]

  async function guardarReferencia(m: MedicionDef, texto: string) {
    const n = num(texto)
    const sig = { ...ajustes.referenciasTest }
    const clave = `${test!.id}.${m.id}`
    if (n === null) delete sig[clave]
    else sig[clave] = n
    await guardarAjuste('referenciasTest', sig)
  }

  if (dolor) {
    return (
      <div>
        <h1>Test detenido</h1>
        <div className="card aviso">
          <b>Se ha registrado «{test.nombre}» sin valor por dolor.</b>
          <p>Si el dolor persiste, consulta a un fisioterapeuta. Esta app es orientativa y no sustituye a un profesional.</p>
        </div>
        <button className="btn pri block" onClick={siguientePaso}>{siguiente ? 'Pasar al siguiente test' : 'Volver a los tests'}</button>
      </div>
    )
  }

  return (
    <div>
      <div className="row sb" style={{ marginBottom: 8 }}>
        <button className="btn sm" onClick={() => nav.tab('tests')}>‹ Tests</button>
        {lote && <span className="sub">Test {idxLote + 1} de {lote.orden.length}</span>}
      </div>
      <h1>{test.nombre}</h1>
      {test.opcional && <p className="sub">Opcional{test.mejorConAyuda ? ' · mejor con ayuda de otra persona' : ''}.</p>}
      <p className="sub">Orientativo, no es un diagnóstico.</p>

      <button className="btn danger block" onClick={() => { if (confirm('¿Detener el test por dolor? Se guardará sin valor.')) void guardar(true) }}>
        Me duele · detener
      </button>

      <div className="card" style={{ marginTop: 12 }}>
        <DibujoTest id={test.id} />
        <h2>Colocación</h2>
        <p>{test.colocacion}</p>
        <h2>Cómo hacerlo</h2>
        <ol className="lista">{test.instrucciones.map((t) => <li key={t}>{t}</li>)}</ol>
        <h2>Errores típicos</h2>
        <ul className="lista">{test.errores.map((t) => <li key={t}>{t}</li>)}</ul>
        {test.notas && <p className="sub" style={{ marginTop: 8 }}>{test.notas}</p>}
      </div>

      <h2>Medir</h2>
      {test.metodo === 'checklist' && test.items ? (
        <div className="card">
          {test.items.map((it) => (
            <div key={it.id} style={{ marginBottom: 12 }}>
              <div>{it.texto}</div>
              <div className="chips">
                {([0, 1, 2] as const).map((p) => (
                  <button key={p} className={`chip ${puntos[it.id] === p ? 'on' : ''}`} onClick={() => {
                    const sig = { ...puntos, [it.id]: p }
                    setPuntos(sig)
                    const s = sumaChecklist(sig, test.items!.map((x) => x.id))
                    setLecturas(s === null ? {} : { checklist: { intentos: [s], valor: s, metodo: 'manual' } })
                  }}>{p}</button>
                ))}
              </div>
            </div>
          ))}
          <p className="sub">0 = no · 1 = a medias · 2 = sí. Suma de esta lista: {sumaChecklist(puntos, test.items.map((x) => x.id)) ?? '—'} / {test.items.length * 2}</p>
          <label className="f">Vídeo de frente (opcional)</label>
          <input type="file" accept="video/*" onChange={(e) => setVideos({ ...videos, frente: e.target.files?.[0] })} />
          <label className="f">Vídeo de perfil (opcional)</label>
          <input type="file" accept="video/*" onChange={(e) => setVideos({ ...videos, perfil: e.target.files?.[0] })} />
          <p className="sub">Los vídeos se guardan solo en tu iPhone.</p>
        </div>
      ) : (
        test.mediciones.map((m) => {
          const l = lecturas[m.id]
          const ref = referenciaEfectiva(test, m, ajustes.referenciasTest)
          const margen = margenDe(m.unidad, margenes)
          const h = historialSerie(hist, test.id, m.id)
          const v = valorActual(m)
          const r = v !== null ? resumenSerie([...h, { fecha: Date.now(), valor: v }], margen) : null
          return (
            <div key={m.id} className="card">
              <div className="row sb">
                <b>{m.etiqueta}{m.opcional ? ' (opcional)' : ''}</b>
                {l && !l.dolor && l.valor !== null && <b>{f(l.valor)}{m.unidad}</b>}
              </div>
              {l && l.metodo === 'sensor' && l.intentos.length > 1 && (
                <p className="sub">Intentos: {l.intentos.map((i) => `${f(i)}${m.unidad}`).join(' · ')} → mediana</p>
              )}
              {ref && <p className="sub">Referencia: {f(ref.valor)}{m.unidad}{ref.editada ? ' (editada por ti)' : ''}. {ref.texto}</p>}
              <div className="row" style={{ marginTop: 8 }}>
                {m.entrada === 'sensor' && (
                  <button className="btn pri grow" onClick={() => setMedidor(m)}>Medir con el móvil</button>
                )}
                <div className="grow row">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={`A mano (${m.unidad})`}
                    value={manual[m.id] ?? ''}
                    onChange={(e) => fijarManual(m, e.target.value)}
                  />
                </div>
              </div>
              {r?.vsAnterior && (
                <p className="sub">{textoCambio(r.vsAnterior.delta, r.vsAnterior.ruido, m.unidad, margen, 'respecto al test anterior')}</p>
              )}
              {r?.vsPrimero && r.n > 2 && (
                <p className="sub">{textoCambio(r.vsPrimero.delta, r.vsPrimero.ruido, m.unidad, margen, 'respecto al primero')}</p>
              )}
              {!r?.vsAnterior && v !== null && <p className="sub">Primera medición: sirve de punto de partida.</p>}
            </div>
          )
        })
      )}

      {test.metodo !== 'checklist' &&
        (() => {
          const porLado = (clave: string) => {
            const [a, b] = medsGrupo(clave)
            if (!a || !b || a.lado === null) return null
            const d = diferenciaLados(valorActual(a), valorActual(b))
            return d === null ? null : { d, u: a.unidad, margen: margenDe(a.unidad, margenes) }
          }
          const lineas = grupos.map((g) => ({ g, x: porLado(g) })).filter((o) => o.x)
          return lineas.length > 0 ? (
            <div className="card">
              <b>Diferencia entre lados</b>
              {lineas.map(({ g, x }) => (
                <p key={g} className="sub">
                  {g ? (medsGrupo(g)[0].etiqueta.split(' · ')[1] ?? g) + ': ' : ''}{f(x!.d)}{x!.u}
                  {x!.d < x!.margen ? ` (dentro del error de medida, ±${f(x!.margen)}${x!.u})` : ''}
                </p>
              ))}
            </div>
          ) : null
        })()}

      <h2>Condiciones</h2>
      <div className="card">
        <p className="sub">Para comparar entre sesiones, repite el test en condiciones parecidas.</p>
        <label className="f">Hora aproximada</label>
        <select value={cond.horaAprox} onChange={(e) => setCond({ ...cond, horaAprox: e.target.value })} disabled={!!lote}>
          {['mañana', 'mediodía', 'tarde', 'noche'].map((h) => <option key={h}>{h}</option>)}
        </select>
        <label className="row" style={{ margin: '10px 0' }}>
          <input type="checkbox" checked={cond.calentamiento} disabled={!!lote} onChange={(e) => setCond({ ...cond, calentamiento: e.target.checked })} />
          <span>Con calentamiento breve</span>
        </label>
        <label className="row" style={{ margin: '10px 0' }}>
          <input type="checkbox" checked={cond.descalzo} disabled={!!lote} onChange={(e) => setCond({ ...cond, descalzo: e.target.checked })} />
          <span>Descalzo</span>
        </label>
        <label className="f">Nota (opcional)</label>
        <input type="text" value={nota} onChange={(e) => setNota(e.target.value)} />
      </div>

      <div className="row" style={{ marginTop: 8 }}>
        {siguiente && <button className="btn grow" onClick={siguientePaso}>Saltar</button>}
        <button className="btn pri grow" disabled={!hayAlgo || guardando} onClick={() => void guardar(false)}>
          {siguiente ? 'Guardar y siguiente' : 'Guardar'}
        </button>
      </div>

      <h2>Evolución</h2>
      {grupos.map((g) => {
        const meds = medsGrupo(g)
        const series: SerieGrafica[] = meds
          .filter((m) => m.lado)
          .map((m) => ({
            nombre: m.lado === 'izq' ? 'Izquierda' : 'Derecha',
            clase: m.lado === 'izq' ? ('s1' as const) : ('s2' as const),
            marcador: m.lado === 'izq' ? ('circulo' as const) : ('cuadrado' as const),
            puntos: historialSerie(hist, test.id, m.id),
          }))
        if (series.length === 0) return null
        const m0 = meds[0]
        const ref = referenciaEfectiva(test, m0, ajustes.referenciasTest)
        const titulo = g === '' ? test.nombre : g === 'cm' ? 'Distancia dedo gordo-pared (cm)' : g === 'tibia' ? 'Inclinación de la tibia' : (m0.etiqueta.split(' · ')[1] ?? test.nombre)
        return (
          <div key={g} className="card">
            <Grafica titulo={titulo} unidad={m0.unidad} series={series} referencia={ref ? { valor: ref.valor, texto: `referencia ${f(ref.valor)}${m0.unidad}` } : null} />
          </div>
        )
      })}
      {test.metodo === 'checklist' && (() => {
        const puntosHist = hist.filter((r) => r.testId === test.id && r.puntos).map((r) => ({ fecha: r.fecha, valor: sumaChecklist(r.puntos, test.items!.map((x) => x.id)) ?? 0 })).sort((a, b) => a.fecha - b.fecha)
        return (
          <div className="card">
            {puntosHist.length === 0 ? <p className="sub">Aún no hay datos.</p> : puntosHist.map((p) => (
              <p key={p.fecha} className="sub">{new Date(p.fecha).toLocaleDateString('es-ES')}: {p.valor} / {test.items!.length * 2}</p>
            ))}
          </div>
        )
      })()}

      <h2>Referencias y fuentes</h2>
      <div className="card">
        {test.mediciones.some((m) => m.referencia) ? (
          test.mediciones.filter((m) => m.referencia).map((m) => {
            const ref = referenciaEfectiva(test, m, ajustes.referenciasTest)!
            return (
              <div key={m.id} style={{ marginBottom: 10 }}>
                <label className="f">Referencia · {m.etiqueta} ({m.unidad})</label>
                <input type="text" inputMode="decimal" defaultValue={String(ref.valor)} onBlur={(e) => void guardarReferencia(m, e.target.value === String(m.referencia!.valor) ? '' : e.target.value)} />
                <p className="sub">Fuente: {m.referencia!.fuente}. Editable: son valores orientativos.</p>
              </div>
            )
          })
        ) : (
          <p className="sub">Este test no tiene valor de referencia con fuente: compara solo con tus resultados anteriores.</p>
        )}
        <ul className="lista">
          {test.fuentes.map((s) => (
            <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--acc)' }}>{s.texto}</a></li>
          ))}
        </ul>
        <p className="sub">Los márgenes de error (1,5 cm y 5°) son una convención tuya, provisional y configurable en Tests.</p>
      </div>

      {medidor && (
        <Medidor
          test={test}
          med={medidor}
          onCancelar={() => setMedidor(null)}
          onTerminar={(l) => {
            const m = medidor
            setMedidor(null)
            if (l.dolor) {
              void guardar(true)
              return
            }
            setLecturas((p) => ({ ...p, [m.id]: { ...l, valor: valorDeIntentos(l.intentos) } }))
            setManual((p) => { const s = { ...p }; delete s[m.id]; return s })
          }}
        />
      )}
    </div>
  )
}
