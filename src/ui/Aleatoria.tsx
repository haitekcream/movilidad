import { useMemo, useState } from 'react'
import { DURACIONES_ALEATORIA, generarRutina } from '../core/aleatoria'
import { duracionRutinaSeg, formatoMin } from '../core/rutina'
import type { Rutina } from '../core/types'
import { db } from '../data/db'
import { useAjustes, useMapaEjercicios, useRutinas } from '../data/hooks'
import type { Nav } from './App'

export function Aleatoria({ nav }: { nav: Nav }) {
  const rutinas = useRutinas()
  const mapa = useMapaEjercicios()
  const ajustes = useAjustes()
  const [min, setMin] = useState<number>(15)
  const [n, setN] = useState(0)
  const [guardada, setGuardada] = useState(false)

  const r: Rutina | null = useMemo(
    () => (rutinas && rutinas.length ? generarRutina(rutinas, mapa, min, ajustes) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rutinas, mapa, min, n, ajustes.prepSeg, ajustes.cambioLadoSeg, ajustes.cambioEjercicioSeg],
  )

  const guardar = async () => {
    if (!r) return
    await db.rutinas.put({ ...r, id: crypto.randomUUID() })
    setGuardada(true)
  }

  return (
    <>
      <div className="top">
        <button className="back" onClick={() => nav.tab('inicio')} aria-label="Volver">←</button>
        <h1 style={{ margin: 0 }}>Rutina aleatoria</h1>
      </div>
      <p className="sub">Se monta con tus ejercicios y tus tiempos habituales, ordenados como sueles hacerlos.</p>

      <div className="chips">
        {DURACIONES_ALEATORIA.map((m) => (
          <span key={m} className={`chip ${min === m ? 'on' : ''}`} onClick={() => { setMin(m); setGuardada(false) }}>{m} min</span>
        ))}
      </div>

      {!r ? (
        <p className="sub">Necesitas importar o crear rutinas primero.</p>
      ) : (
        <>
          <p className="sub">{r.pasos.length} ejercicios · ~{formatoMin(duracionRutinaSeg(r, mapa, ajustes))} (con preparación y transiciones)</p>
          <button className="btn pri block" style={{ margin: '6px 0' }} onClick={() => nav.empezar(r.id, false, r)}>▶ Empezar</button>
          <div className="row" style={{ marginBottom: 12 }}>
            <button className="btn grow" onClick={() => { setN(n + 1); setGuardada(false) }}>🎲 Otra distinta</button>
            <button className="btn grow" onClick={guardar} disabled={guardada}>{guardada ? '✓ Guardada' : 'Guardar'}</button>
          </div>
          {r.pasos.map((p, i) => {
            const e = mapa.get(p.ejercicioId)
            const lados = (p.lado ?? e?.lado) === 'por_lados'
            return (
              <div key={p.id} className="card">
                <div className="row sb">
                  <b>{i + 1}. {e?.nombre}</b>
                  <span className="sub">{(p.duracionSeg ?? 0) / 60} min{lados ? ' por lado' : ''}</span>
                </div>
              </div>
            )
          })}
        </>
      )}
    </>
  )
}
