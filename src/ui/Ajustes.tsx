import { useRef, useState } from 'react'
import { parseRutinasJson, planificarImport } from '../core/importar'
import { guardarAjuste, db } from '../data/db'
import { useAjustes } from '../data/hooks'
import { desbloquearAudio, hablar, pitido } from '../platform/audio'

export function Ajustes() {
  const a = useAjustes()
  const fichero = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const importar = async (f: File) => {
    try {
      const r = parseRutinasJson(await f.text())
      const [ej, ru] = await Promise.all([db.ejercicios.toArray(), db.rutinas.toCollection().primaryKeys()])
      const plan = planificarImport(r, new Map(ej.map((e) => [e.id, e])), new Set(ru))
      await db.transaction('rw', db.ejercicios, db.rutinas, async () => {
        await db.ejercicios.bulkAdd(plan.ejerciciosNuevos)
        for (const c of plan.ejerciciosCompletar) await db.ejercicios.update(c.id, c.cambios)
        await db.rutinas.bulkAdd(plan.rutinasNuevas)
      })
      setMsg(
        `Importado: ${plan.rutinasNuevas.length} rutinas y ${plan.ejerciciosNuevos.length} ejercicios nuevos; ` +
          `${plan.ejerciciosCompletar.length} fichas de ejercicios completadas` +
          (plan.rutinasOmitidas || plan.ejerciciosOmitidos
            ? ` (${plan.rutinasOmitidas} rutinas y ${plan.ejerciciosOmitidos} ejercicios ya existían y no se han tocado).`
            : '.'),
      )
    } catch (e) {
      setMsg(`No se pudo importar: ${(e as Error).message}`)
    }
  }

  const num = (k: 'prepSeg' | 'cambioLadoSeg' | 'cambioEjercicioSeg', etiqueta: string) => (
    <>
      <label className="f">{etiqueta}</label>
      <input type="number" inputMode="numeric" min={0} max={60} value={a[k]} onChange={(e) => void guardarAjuste(k, Math.max(0, Math.min(60, +e.target.value || 0)))} />
    </>
  )

  return (
    <>
      <h1>Ajustes</h1>

      <div className="card">
        <b>Cronómetro</b>
        {num('prepSeg', 'Cuenta de preparación al empezar (s)')}
        {num('cambioLadoSeg', 'Transición entre lados (s)')}
        {num('cambioEjercicioSeg', 'Transición entre ejercicios (s)')}
        <div className="chips" style={{ marginTop: 14 }}>
          <span className={`chip ${a.sonido ? 'on' : ''}`} onClick={() => { desbloquearAudio(); void guardarAjuste('sonido', !a.sonido) }}>🔔 Pitidos</span>
          <span className={`chip ${a.voz ? 'on' : ''}`} onClick={() => { desbloquearAudio(); void guardarAjuste('voz', !a.voz) }}>🗣 Voz en español</span>
        </div>
        <button className="btn sm" onClick={() => { desbloquearAudio(); setTimeout(() => { pitido('aviso'); if (a.voz) hablar('Siguiente: Pigeon, izquierda') }, 80) }}>Probar sonido</button>
        <p className="sub" style={{ marginTop: 10 }}>
          Con la pantalla bloqueada iOS no garantiza el sonido ni la voz. La app mantiene la pantalla encendida mientras haces la rutina.
        </p>
      </div>

      <div className="card">
        <b>Importar rutinas</b>
        <p className="sub">Elige el archivo rutinas.json. Lo que ya existe en la app no se pisa; solo se rellenan fichas de ejercicios que estén vacías (zona, material, instrucciones).</p>
        <input ref={fichero} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importar(f); e.target.value = '' }} />
        <button className="btn pri block" onClick={() => fichero.current?.click()}>Importar rutinas.json</button>
        {msg && <p style={{ marginTop: 10 }}>{msg}</p>}
      </div>

      <p className="sub">Tus datos se guardan solo en este iPhone. Las copias de seguridad llegarán en la Fase 3.</p>
    </>
  )
}
