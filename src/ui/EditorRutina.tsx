import { useEffect, useState } from 'react'
import { ETIQUETAS_BASE, type Paso, type Rutina } from '../core/types'
import { db, nuevoId } from '../data/db'
import { useEjercicios, useRutinas } from '../data/hooks'
import type { Nav } from './App'

export function EditorRutina({ id, nav }: { id: string | null; nav: Nav }) {
  const rutinas = useRutinas()
  const ejercicios = useEjercicios()
  const [r, setR] = useState<Rutina | null>(null)

  useEffect(() => {
    if (r || !rutinas) return
    const ex = id ? rutinas.find((x) => x.id === id) : null
    setR(ex ? structuredClone(ex) : { id: nuevoId(), nombre: '', objetivo: '', etiquetas: [], notas: '', pasos: [], creada: Date.now() })
  }, [rutinas, id, r])

  if (!r || !ejercicios) return null
  const orden = [...ejercicios].sort((a, b) => a.nombre.localeCompare(b.nombre))
  const set = (p: Partial<Rutina>) => setR({ ...r, ...p })
  const setPaso = (i: number, p: Partial<Paso>) => set({ pasos: r.pasos.map((x, j) => (j === i ? { ...x, ...p } : x)) })
  const mover = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= r.pasos.length) return
    const a = [...r.pasos]
    ;[a[i], a[j]] = [a[j], a[i]]
    set({ pasos: a })
  }
  const toggleEt = (e: string) => set({ etiquetas: r.etiquetas.includes(e) ? r.etiquetas.filter((x) => x !== e) : [...r.etiquetas, e] })
  const nuevoPaso = () =>
    set({ pasos: [...r.pasos, { id: nuevoId(), ejercicioId: '', series: 1, duracionSeg: 60, repeticiones: null, descansoSeg: 0, notas: '' }] })
  const valido = r.pasos.every((p) => p.ejercicioId)

  const guardar = async () => {
    await db.rutinas.put(r)
    nav.ir({ t: 'detalle', id: r.id })
  }

  return (
    <>
      <div className="top">
        <button className="back" onClick={() => (id ? nav.ir({ t: 'detalle', id }) : nav.tab('rutinas'))} aria-label="Cancelar">←</button>
        <h1 style={{ margin: 0 }}>{id ? 'Editar rutina' : 'Nueva rutina'}</h1>
      </div>

      <label className="f">Nombre {r.numero && !r.nombre ? `(si lo dejas vacío se llama «Rutina ${r.numero}»)` : ''}</label>
      <input type="text" value={r.nombre} onChange={(e) => set({ nombre: e.target.value })} />
      <label className="f">Objetivo</label>
      <input type="text" value={r.objetivo} onChange={(e) => set({ objetivo: e.target.value })} />
      <label className="f">Etiquetas</label>
      <div className="chips">
        {[...new Set([...ETIQUETAS_BASE, ...r.etiquetas])].map((e) => (
          <span key={e} className={`chip ${r.etiquetas.includes(e) ? 'on' : ''}`} onClick={() => toggleEt(e)}>{e}</span>
        ))}
      </div>
      <label className="f">Notas</label>
      <textarea value={r.notas} onChange={(e) => set({ notas: e.target.value })} />

      <h2>Pasos</h2>
      {r.pasos.map((p, i) => (
        <div key={p.id} className="card">
          <div>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 8 }}>
              <span className="sub grow">Paso {i + 1}</span>
              <button className="btn sm" onClick={() => mover(i, -1)} aria-label="Subir">▲</button>
              <button className="btn sm" onClick={() => mover(i, 1)} aria-label="Bajar">▼</button>
              <button className="btn sm danger" onClick={() => set({ pasos: r.pasos.filter((_, j) => j !== i) })} aria-label="Quitar">✕</button>
            </div>
            <div>
              <select value={p.ejercicioId} onChange={(e) => setPaso(i, { ejercicioId: e.target.value })}>
                <option value="">— elige ejercicio —</option>
                {orden.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
              <div className="row" style={{ marginTop: 8 }}>
                <div className="grow">
                  <label className="f">Series</label>
                  <input type="number" inputMode="numeric" min={1} value={p.series} onChange={(e) => setPaso(i, { series: Math.max(1, +e.target.value || 1) })} />
                </div>
                <div className="grow">
                  <label className="f">Modo</label>
                  <select value={p.duracionSeg !== null ? 'tiempo' : 'reps'} onChange={(e) => setPaso(i, e.target.value === 'tiempo' ? { duracionSeg: 60, repeticiones: null } : { duracionSeg: null, repeticiones: 10 })}>
                    <option value="tiempo">Tiempo</option>
                    <option value="reps">Repeticiones</option>
                  </select>
                </div>
                <div className="grow">
                  <label className="f">{p.duracionSeg !== null ? 'Segundos' : 'Reps'}</label>
                  <input type="number" inputMode="numeric" min={1} value={p.duracionSeg ?? p.repeticiones ?? ''}
                    onChange={(e) => { const v = Math.max(1, +e.target.value || 1); setPaso(i, p.duracionSeg !== null ? { duracionSeg: v } : { repeticiones: v }) }} />
                </div>
              </div>
              <div className="row">
                <div className="grow">
                  <label className="f">Descanso entre series (s)</label>
                  <input type="number" inputMode="numeric" min={0} value={p.descansoSeg} onChange={(e) => setPaso(i, { descansoSeg: Math.max(0, +e.target.value || 0) })} />
                </div>
                <div className="grow">
                  <label className="f">Lados</label>
                  <select value={p.lado ?? ''} onChange={(e) => setPaso(i, { lado: (e.target.value || undefined) as Paso['lado'] })}>
                    <option value="">Según ejercicio</option>
                    <option value="bilateral">Bilateral</option>
                    <option value="por_lados">Por lados</option>
                  </select>
                </div>
              </div>
              <label className="f">Notas</label>
              <input type="text" value={p.notas} onChange={(e) => setPaso(i, { notas: e.target.value })} />
            </div>          </div>
        </div>
      ))}
      <button className="btn block" onClick={nuevoPaso}>+ Añadir paso</button>
      <button className="btn pri block" style={{ marginTop: 16 }} onClick={guardar} disabled={!valido}>Guardar</button>
      {!valido && <p className="sub">Todos los pasos necesitan un ejercicio.</p>}
    </>
  )
}
