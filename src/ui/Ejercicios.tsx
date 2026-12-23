import { useState } from 'react'
import { ZONAS, type Ejercicio } from '../core/types'
import { db, nuevoId } from '../data/db'
import { useEjercicios, useRutinas } from '../data/hooks'
import { Fuente } from './FichaEjercicio'

export function Ejercicios() {
  const ejercicios = useEjercicios()
  const rutinas = useRutinas()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Ejercicio | null>(null)

  if (!ejercicios || !rutinas) return null

  if (sel) {
    return <Editor e={sel} todos={ejercicios} usos={rutinas.reduce((n, r) => n + r.pasos.filter((p) => p.ejercicioId === sel.id).length, 0)} onCerrar={() => setSel(null)} />
  }
  const lista = ejercicios
    .filter((e) => e.nombre.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))

  return (
    <>
      <div className="row sb">
        <h1>Ejercicios</h1>
        <button className="btn pri sm" onClick={() => setSel({ id: nuevoId(), nombre: '', zona: '', lado: 'bilateral', instrucciones: '', material: '' })}>+ Nuevo</button>
      </div>
      <input type="text" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="sub">{lista.length} ejercicios. Asigna zona a cada uno para ver los minutos por zona en el Historial.</p>
      {lista.map((e) => (
        <div key={e.id} className="card tap" onClick={() => setSel(e)}>
          <div className="row sb">
            <b>{e.nombre}</b>
            <span className="tag">{e.lado === 'por_lados' ? 'por lados' : 'bilateral'}</span>
          </div>
          <p className="sub">{e.zona || 'Sin zona'}{e.material ? ` · ${e.material}` : ''}</p>
        </div>
      ))}
    </>
  )
}

function Editor({ e, todos, usos, onCerrar }: { e: Ejercicio; todos: Ejercicio[]; usos: number; onCerrar: () => void }) {
  const [x, setX] = useState<Ejercicio>(e)
  const [destino, setDestino] = useState('')
  const existe = todos.some((t) => t.id === e.id)
  const foto = x.foto ? URL.createObjectURL(x.foto) : null

  const guardar = async () => {
    if (!x.nombre.trim()) return
    await db.ejercicios.put({ ...x, nombre: x.nombre.trim() })
    onCerrar()
  }
  const borrar = async () => {
    if (usos > 0) return alert('Este ejercicio se usa en rutinas. Quítalo de ellas o fusiónalo con otro.')
    if (!confirm('¿Borrar este ejercicio?')) return
    await db.ejercicios.delete(e.id)
    onCerrar()
  }
  const fusionar = async () => {
    const t = todos.find((y) => y.id === destino)
    if (!t) return
    if (!confirm(`Todos los usos de «${e.nombre}» pasarán a «${t.nombre}» y «${e.nombre}» desaparecerá. ¿Continuar?`)) return
    await db.transaction('rw', db.rutinas, db.ejercicios, async () => {
      const rs = await db.rutinas.toArray()
      for (const r of rs) {
        if (r.pasos.some((p) => p.ejercicioId === e.id)) {
          await db.rutinas.put({
            ...r,
            pasos: r.pasos.map((p) =>
              p.ejercicioId === e.id ? { ...p, ejercicioId: t.id, lado: p.lado ?? (e.lado !== t.lado ? e.lado : undefined) } : p,
            ),
          })
        }
      }
      await db.ejercicios.delete(e.id)
    })
    onCerrar()
  }

  return (
    <>
      <div className="top">
        <button className="back" onClick={onCerrar} aria-label="Volver">←</button>
        <h1 style={{ margin: 0 }}>{existe ? 'Ejercicio' : 'Nuevo ejercicio'}</h1>
      </div>
      <label className="f">Nombre</label>
      <input type="text" value={x.nombre} onChange={(ev) => setX({ ...x, nombre: ev.target.value })} />
      <label className="f">Zona corporal</label>
      <select value={x.zona} onChange={(ev) => setX({ ...x, zona: ev.target.value })}>
        <option value="">Sin zona</option>
        {ZONAS.map((z) => <option key={z}>{z}</option>)}
      </select>
      <label className="f">Lados</label>
      <select value={x.lado} onChange={(ev) => setX({ ...x, lado: ev.target.value as Ejercicio['lado'] })}>
        <option value="bilateral">Bilateral</option>
        <option value="por_lados">Por lados (izquierda y derecha)</option>
      </select>
      <label className="f">Material</label>
      <input type="text" value={x.material} onChange={(ev) => setX({ ...x, material: ev.target.value })} />
      <label className="f">Instrucciones</label>
      <textarea style={{ minHeight: 180 }} value={x.instrucciones} onChange={(ev) => setX({ ...x, instrucciones: ev.target.value, provisional: false })} />
      {x.provisional && <p className="sub">⚠️ Ficha provisional. Si la editas, dejará de estar marcada así.</p>}
      {x.fuente && <p className="sub">Fuente: <Fuente texto={x.fuente} /></p>}
      <label className="f">Foto propia (opcional)</label>
      {foto && <img src={foto} alt="" style={{ maxWidth: '100%', borderRadius: 12 }} />}
      <input type="file" accept="image/*" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) setX({ ...x, foto: f }) }} />

      <button className="btn pri block" style={{ marginTop: 16 }} onClick={guardar}>Guardar</button>

      {existe && (
        <>
          <h2>Fusionar con otro ejercicio</h2>
          <p className="sub">Útil si dos nombres son el mismo ejercicio. Se usa en {usos} pasos.</p>
          <select value={destino} onChange={(ev) => setDestino(ev.target.value)}>
            <option value="">— conservar este otro —</option>
            {todos.filter((t) => t.id !== e.id).sort((a, b) => a.nombre.localeCompare(b.nombre)).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
          <button className="btn block" style={{ marginTop: 8 }} disabled={!destino} onClick={fusionar}>Fusionar en el elegido</button>
          <button className="btn danger block" style={{ marginTop: 12 }} onClick={borrar}>Borrar ejercicio</button>
        </>
      )}
    </>
  )
}
