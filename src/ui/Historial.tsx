import { useState } from 'react'
import { minutosPorZona, racha, sesionesPorDia } from '../core/stats'
import { useSesiones } from '../data/hooks'
import { db } from '../data/db'

const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export function Historial() {
  const sesiones = useSesiones()
  const [ref, setRef] = useState(() => { const d = new Date(); return { a: d.getFullYear(), m: d.getMonth() } })
  const [rango, setRango] = useState(30)
  if (!sesiones) return null

  const hoy = new Date()
  const porDia = sesionesPorDia(sesiones, ref.a, ref.m)
  const diasMes = new Date(ref.a, ref.m + 1, 0).getDate()
  const offset = (new Date(ref.a, ref.m, 1).getDay() + 6) % 7
  const desde = Date.now() - rango * 86_400_000
  const zonas = Object.entries(minutosPorZona(sesiones, desde)).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...zonas.map((z) => z[1]))
  const mueve = (d: number) => { const f = new Date(ref.a, ref.m + d, 1); setRef({ a: f.getFullYear(), m: f.getMonth() }) }

  return (
    <>
      <h1>Historial</h1>
      <div className="card">
        <div className="row sb">
          <b>Racha actual</b>
          <b style={{ fontSize: '1.6rem' }}>{racha(sesiones, Date.now())} 🔥</b>
        </div>
        <p className="sub">{sesiones.length} {sesiones.length === 1 ? 'sesión guardada' : 'sesiones guardadas'}</p>
      </div>

      <div className="card">
        <div className="row sb" style={{ marginBottom: 8 }}>
          <button className="btn sm" onClick={() => mueve(-1)}>‹</button>
          <b style={{ textTransform: 'capitalize' }}>{new Date(ref.a, ref.m, 1).toLocaleDateString('es-ES', { month: 'long' })} {ref.a}</b>
          <button className="btn sm" onClick={() => mueve(1)}>›</button>
        </div>
        <div className="cal">
          {DIAS.map((d) => <div key={d} className="h">{d}</div>)}
          {Array.from({ length: offset }, (_, i) => <div key={`o${i}`} />)}
          {Array.from({ length: diasMes }, (_, i) => {
            const d = i + 1
            const esHoy = hoy.getFullYear() === ref.a && hoy.getMonth() === ref.m && hoy.getDate() === d
            return <div key={d} className={`d ${porDia[d] ? 'on' : ''} ${esHoy ? 'hoy' : ''}`}>{d}</div>
          })}
        </div>
      </div>

      <div className="card">
        <div className="row sb">
          <b>Minutos por zona</b>
          <select value={rango} onChange={(e) => setRango(+e.target.value)} style={{ width: 'auto' }}>
            <option value={7}>7 días</option>
            <option value={30}>30 días</option>
            <option value={90}>90 días</option>
          </select>
        </div>
        {zonas.length === 0 && <p className="sub">Sin datos en este periodo.</p>}
        {zonas.map(([z, m]) => (
          <div key={z} style={{ marginTop: 10 }}>
            <div className="row sb"><span>{z}</span><span className="sub">{m.toLocaleString('es-ES')} min</span></div>
            <div className="bar"><i style={{ width: `${(m / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>

      <h2>Sesiones</h2>
      {sesiones.slice(0, 40).map((s) => (
        <div key={s.id} className="card">
          <div className="row sb">
            <b>{s.rutinaNombre}</b>
            <button className="btn sm danger" onClick={() => { if (confirm('¿Borrar esta sesión?')) void db.sesiones.delete(s.id) }}>Borrar</button>
          </div>
          <p className="sub">
            {new Date(s.fecha).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })} · {Math.round(s.duracionRealSeg / 60)} min
            {s.sensacion ? ` · ${s.sensacion}/5` : ''}
          </p>
          {s.nota && <p className="sub">«{s.nota}»</p>}
        </div>
      ))}
    </>
  )
}
