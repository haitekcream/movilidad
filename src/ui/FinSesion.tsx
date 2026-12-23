import { useState } from 'react'
import type { ResumenSesion } from '../core/timer'
import { db, nuevoId } from '../data/db'

const CARAS = ['😣', '😕', '😐', '🙂', '😄']

export function FinSesion({ rutinaId, rutinaNombre, resumen, onCerrar }: {
  rutinaId: string
  rutinaNombre: string
  resumen: ResumenSesion
  onCerrar: () => void
}) {
  const [sens, setSens] = useState<number | null>(null)
  const [nota, setNota] = useState('')
  const hechos = resumen.pasos.filter((p) => p.estado === 'hecho').length

  const guardar = async () => {
    await db.sesiones.add({
      id: nuevoId(), fecha: Date.now(), rutinaId, rutinaNombre,
      pasos: resumen.pasos, duracionRealSeg: resumen.duracionRealSeg,
      sensacion: sens, nota, minutosPorZona: resumen.minutosPorZona,
    })
    onCerrar()
  }

  return (
    <>
      <h1>¡Sesión terminada! 🎉</h1>
      <p><b>{rutinaNombre}</b></p>
      <p className="sub">{Math.round(resumen.duracionRealSeg / 60)} min reales · {hechos} de {resumen.pasos.length} ejercicios hechos</p>

      <h2>¿Cómo te has sentido?</h2>
      <div className="emoji5">
        {CARAS.map((c, i) => (
          <button key={c} className={sens === i + 1 ? 'on' : ''} onClick={() => setSens(sens === i + 1 ? null : i + 1)} aria-label={`Sensación ${i + 1} de 5`}>{c}</button>
        ))}
      </div>
      <label className="f">Nota (opcional)</label>
      <textarea value={nota} onChange={(e) => setNota(e.target.value)} />

      <button className="btn pri block" style={{ marginTop: 16 }} onClick={guardar}>Guardar sesión</button>
      <button className="btn block danger" style={{ marginTop: 10 }} onClick={() => { if (confirm('¿Descartar esta sesión sin guardarla?')) onCerrar() }}>Descartar</button>
    </>
  )
}
