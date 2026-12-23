import { useMemo, useState } from 'react'
import { duracionRutinaSeg, formatoMin, zonasDeRutina } from '../core/rutina'
import { ETIQUETAS_BASE, tituloRutina } from '../core/types'
import { useAjustes, useMapaEjercicios, useRutinas } from '../data/hooks'
import type { Nav } from './App'

export function Rutinas({ nav }: { nav: Nav }) {
  const rutinas = useRutinas()
  const mapa = useMapaEjercicios()
  const ajustes = useAjustes()
  const [zona, setZona] = useState('')
  const [etiqueta, setEtiqueta] = useState('')
  const [dur, setDur] = useState('')

  const filas = useMemo(
    () =>
      (rutinas ?? []).map((r) => ({
        r, seg: duracionRutinaSeg(r, mapa, ajustes), zonas: zonasDeRutina(r, mapa),
      })),
    [rutinas, mapa, ajustes],
  )
  const zonas = useMemo(() => [...new Set(filas.flatMap((f) => f.zonas))].sort(), [filas])
  const etiquetas = useMemo(
    () => [...new Set([...ETIQUETAS_BASE, ...filas.flatMap((f) => f.r.etiquetas)])],
    [filas],
  )

  const visibles = filas.filter(({ r, seg, zonas: z }) => {
    if (zona && !z.includes(zona)) return false
    if (etiqueta && !r.etiquetas.includes(etiqueta)) return false
    const min = seg / 60
    if (dur === 'corta' && min > 12) return false
    if (dur === 'media' && (min <= 12 || min > 22)) return false
    if (dur === 'larga' && min <= 22) return false
    return true
  })

  return (
    <>
      <div className="row sb">
        <h1>Rutinas</h1>
        <div className="row"><button className="btn sm" onClick={() => nav.ir({ t: 'aleatoria' })}>🎲</button><button className="btn pri sm" onClick={() => nav.ir({ t: 'editor', id: null })}>+ Nueva</button></div>
      </div>

      <div className="row wrap">
        <select value={zona} onChange={(e) => setZona(e.target.value)} style={{ flex: 1 }}>
          <option value="">Toda zona</option>
          {zonas.map((z) => <option key={z}>{z}</option>)}
        </select>
        <select value={dur} onChange={(e) => setDur(e.target.value)} style={{ flex: 1 }}>
          <option value="">Toda duración</option>
          <option value="corta">Hasta 12 min</option>
          <option value="media">12 a 22 min</option>
          <option value="larga">Más de 22 min</option>
        </select>
      </div>
      <div className="chips">
        <span className={`chip ${etiqueta === '' ? 'on' : ''}`} onClick={() => setEtiqueta('')}>Todas</span>
        {etiquetas.map((e) => (
          <span key={e} className={`chip ${etiqueta === e ? 'on' : ''}`} onClick={() => setEtiqueta(etiqueta === e ? '' : e)}>{e}</span>
        ))}
      </div>

      {rutinas && rutinas.length === 0 && (
        <p className="sub">No hay rutinas todavía. Importa tu JSON desde Ajustes o crea una nueva.</p>
      )}
      <p className="sub">{visibles.length} de {filas.length}</p>

      {visibles.map(({ r, seg, zonas: z }) => (
        <div key={r.id} className="card tap" onClick={() => nav.ir({ t: 'detalle', id: r.id })}>
          <div className="row sb">
            <b>{tituloRutina(r)}</b>
            <span className="sub">~{formatoMin(seg)}</span>
          </div>
          <p className="sub">{r.pasos.length} ejercicios</p>
          <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
            {r.etiquetas.map((e) => <span key={e} className="tag">{e}</span>)}
            {z.slice(0, 4).map((x) => <span key={x} className="tag">{x}</span>)}
          </div>
        </div>
      ))}
    </>
  )
}
