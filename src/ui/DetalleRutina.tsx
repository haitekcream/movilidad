import { useState } from 'react'
import { duracionRutinaSeg, formatoMin } from '../core/rutina'
import { FichaEjercicio } from './FichaEjercicio'
import { tituloRutina } from '../core/types'
import { db, nuevoId } from '../data/db'
import { useAjustes, useMapaEjercicios, useRutinas } from '../data/hooks'
import type { Nav } from './App'

export function DetalleRutina({ id, nav }: { id: string; nav: Nav }) {
  const rutinas = useRutinas()
  const mapa = useMapaEjercicios()
  const ajustes = useAjustes()
  const [abierto, setAbierto] = useState<string | null>(null)
  const r = rutinas?.find((x) => x.id === id)
  if (!r) return <button className="btn" onClick={() => nav.tab('rutinas')}>← Volver</button>

  const duplicar = async () => {
    const copia = {
      ...r, id: nuevoId(), nombre: `${tituloRutina(r)} (copia)`, numero: undefined, creada: Date.now(),
      pasos: r.pasos.map((p) => ({ ...p, id: nuevoId() })),
    }
    await db.rutinas.add(copia)
    nav.ir({ t: 'editor', id: copia.id })
  }
  const borrar = async () => {
    if (!confirm(`¿Borrar «${tituloRutina(r)}»? Las sesiones pasadas se conservan.`)) return
    await db.rutinas.delete(r.id)
    nav.tab('rutinas')
  }

  return (
    <>
      <div className="top">
        <button className="back" onClick={() => nav.tab('rutinas')} aria-label="Volver">←</button>
        <h1 style={{ margin: 0 }}>{tituloRutina(r)}</h1>
      </div>
      <p className="sub">
        {r.pasos.length} ejercicios · ~{formatoMin(duracionRutinaSeg(r, mapa, ajustes))}
        {r.objetivo ? ` · ${r.objetivo}` : ''}
      </p>
      {r.notas && <p className="card aviso sub">{r.notas}</p>}
      <button className="btn pri block" style={{ margin: '8px 0 12px' }} onClick={() => nav.empezar(r.id)} disabled={r.pasos.length === 0}>▶ Empezar</button>

      {r.pasos.map((p, i) => {
        const e = mapa.get(p.ejercicioId)
        const lados = (p.lado ?? e?.lado) === 'por_lados'
        return (
          <div key={p.id} className="card tap" onClick={() => e && setAbierto(abierto === p.id ? null : p.id)}>
            <div className="row sb">
              <b>{i + 1}. {e?.nombre ?? '(ejercicio borrado)'}</b>
              <span className="sub">
                {p.duracionSeg !== null ? `${p.duracionSeg / 60 >= 1 && p.duracionSeg % 60 === 0 ? p.duracionSeg / 60 + ' min' : p.duracionSeg + ' s'}` : `${p.repeticiones ?? '?'} rep`}
                {p.series > 1 ? ` × ${p.series}` : ''}{lados ? ' por lado' : ''}
              </span>
            </div>
            {p.notas && <p className="sub">{p.notas}</p>}
            {e && abierto === p.id ? (
              <div style={{ marginTop: 8 }}><FichaEjercicio e={e} /></div>
            ) : (
              e && <p className="sub" style={{ marginTop: 4 }}>Toca para ver cómo se hace</p>
            )}
          </div>
        )
      })}

      <div className="row wrap" style={{ marginTop: 8 }}>
        <button className="btn grow" onClick={() => nav.ir({ t: 'editor', id: r.id })}>Editar</button>
        <button className="btn grow" onClick={duplicar}>Duplicar</button>
        <button className="btn danger grow" onClick={borrar}>Borrar</button>
      </div>
    </>
  )
}
