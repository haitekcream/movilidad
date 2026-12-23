import { useEffect, useMemo, useRef, useState } from 'react'
import { buildPlan, type PlanStep } from '../core/plan'
import { formatoReloj } from '../core/rutina'
import {
  anterior, createTimer, hecho, masTiempo, pause, progreso, restanteMs, resume, resumirSesion,
  segmentoActual, siguiente, tick, type ResumenSesion, type TimerEvent, type TimerState,
} from '../core/timer'
import { SIN_ZONA, type Ajustes, type Ejercicio } from '../core/types'
import { FichaEjercicio } from './FichaEjercicio'
import { db } from '../data/db'
import { callar, hablar, pitido } from '../platform/audio'
import { PantallaEncendida } from '../platform/wakelock'

interface Props {
  pasos: PlanStep[]
  rutinaId: string
  rutinaNombre: string
  ajustes: Ajustes
  ejercicios: Map<string, Ejercicio>
  inicial?: TimerState
  onSalir: () => void
  onTerminar: (r: ResumenSesion) => void
}

const TEXTO_TRANSICION: Record<string, string> = {
  inicio: 'PREPÁRATE',
  lado: 'CAMBIO DE LADO',
  ejercicio: 'SIGUIENTE EJERCICIO',
  descanso: 'DESCANSO',
}

export function Reproductor({ pasos, rutinaId, rutinaNombre, ajustes, ejercicios, inicial, onSalir, onTerminar }: Props) {
  const ref = useRef<TimerState>(
    inicial ?? createTimer(buildPlan(pasos, ajustes), Date.now()),
  )
  const [, setV] = useState(0)
  const [menu, setMenu] = useState(false)
  const [ficha, setFicha] = useState(false)
  const ultimoPitido = useRef(-1)
  const acabado = useRef(false)
  const ajRef = useRef(ajustes)
  ajRef.current = ajustes
  const render = () => setV((v) => v + 1)

  const guardar = (s: TimerState) => {
    void db.en_curso.put({
      id: 'actual', rutinaId, rutinaNombre, guardado: Date.now(),
      pasos, timer: { ...s, running: false },
    })
  }

  const aplicar = (s: TimerState, events: TimerEvent[]) => {
    ref.current = s
    for (const e of events) {
      if (e.type === 'segment') {
        ultimoPitido.current = -1
        if (ajRef.current.sonido) pitido('cambio')
        const seg = s.plan[e.index]
        if (ajRef.current.voz && seg.kind !== 'work' && seg.siguiente) {
          hablar(seg.motivo === 'lado' ? `Cambio de lado. ${seg.siguiente}` : seg.motivo === 'descanso' ? 'Descanso' : `Siguiente: ${seg.siguiente}`)
        }
        guardar(s)
      } else if (e.type === 'finished' && !acabado.current) {
        acabado.current = true
        if (ajRef.current.sonido) pitido('fin')
        void db.en_curso.delete('actual')
        onTerminar(resumirSesion(s, pasos, SIN_ZONA))
      }
    }
  }

  const avanzar = () => {
    const r = tick(ref.current, Date.now())
    aplicar(r.state, r.events)
    const s = ref.current
    if (s.running && !s.finished) {
      const rem = restanteMs(s)
      if (rem !== null) {
        const sec = Math.ceil(rem / 1000)
        if (sec >= 1 && sec <= 3 && sec !== ultimoPitido.current) {
          ultimoPitido.current = sec
          if (ajRef.current.sonido) pitido('aviso')
        }
      }
    }
    render()
  }

  useEffect(() => {
    const t = setInterval(avanzar, 100)
    const g = setInterval(() => {
      if (ref.current.running) guardar(tick(ref.current, Date.now()).state)
    }, 5000)
    const vis = () => document.visibilityState === 'visible' && avanzar()
    document.addEventListener('visibilitychange', vis)
    const wl = new PantallaEncendida()
    void wl.activar()
    return () => {
      clearInterval(t)
      clearInterval(g)
      document.removeEventListener('visibilitychange', vis)
      void wl.liberar()
      callar()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const s = ref.current
  const seg = segmentoActual(s)
  const esTrabajo = seg.kind === 'work'
  const reps = esTrabajo && seg.durationMs === null
  const rem = restanteMs(s)
  const nTrabajo = useMemo(() => s.plan.filter((x) => x.kind === 'work').length, [s.plan])
  const idxTrabajo = s.plan.slice(0, s.index + 1).filter((x) => x.kind === 'work').length
  const pct = Math.round(progreso(s) * 100)
  const pausado = !s.running && !s.finished

  const reloj = reps ? formatoReloj(Math.floor(s.elapsedMs / 1000) * 1000) : formatoReloj(rem ?? 0)
  const claseReloj = seg.kind === 'prep' ? 'prep' : esTrabajo ? '' : 'trans'

  const act = (fn: (st: TimerState, now: number) => { state: TimerState; events: TimerEvent[] }) => {
    const r = fn(ref.current, Date.now())
    aplicar(r.state, r.events)
    guardar(ref.current)
    render()
  }
  const alternarPausa = () => {
    if (s.running) act(pause)
    else {
      ref.current = resume(ref.current, Date.now())
      render()
    }
  }

  const terminarAhora = () => {
    const st = tick(ref.current, Date.now()).state
    acabado.current = true
    void db.en_curso.delete('actual')
    onTerminar(resumirSesion(st, pasos, SIN_ZONA))
  }

  const cabecera = esTrabajo ? seg.nombre : seg.siguiente ? seg.siguiente.split(' · ')[0] : seg.nombre
  const ladoTxt = seg.lado ?? ''

  return (
    <div className="player">
      <div className="row sb">
        <button className="btn sm" onClick={() => { if (s.running) act(pause); setMenu(true) }}>✕ Salir</button>
        <span className="sub">{rutinaNombre}</span>
      </div>

      <div className="info" style={{ marginTop: 8 }}>
        {esTrabajo ? TEXTO_SEG(seg.set, seg.sets) : TEXTO_TRANSICION[seg.motivo ?? 'ejercicio']}
      </div>
      <div className="nombre">{cabecera}</div>
      <div className="lado">{ladoTxt ? ladoTxt.charAt(0).toUpperCase() + ladoTxt.slice(1) : ''}</div>
      {ejercicios.has(seg.ejercicioId) && (
        <div style={{ textAlign: 'center' }}>
          <button className="btn sm" onClick={() => setFicha(true)}>ℹ️ Cómo se hace</button>
        </div>
      )}

      <div className={`reloj ${claseReloj}`}>{reloj}</div>

      {reps && <p className="sub" style={{ textAlign: 'center', fontSize: '1.3rem' }}>{seg.reps ?? '?'} repeticiones</p>}
      <div className="sig">
        {esTrabajo
          ? seg.siguiente ? <>Siguiente: <b>{seg.siguiente}</b></> : <b>Último ejercicio</b>
          : <>A continuación: <b>{seg.siguiente}</b></>}
      </div>

      <div className="row sb sub" style={{ marginBottom: 4 }}>
        <span>Ejercicio {Math.min(idxTrabajo, nTrabajo)} de {nTrabajo}</span>
        <span>{pct}%</span>
      </div>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>

      {reps && (
        <button className="btn pri hecho" onClick={() => act(hecho)}>✓ Hecho</button>
      )}
      <div className="ctrl">
        <button onClick={() => act(anterior)}><span className="g">⏮</span>Anterior</button>
        <button className="pri" onClick={alternarPausa}><span className="g">{pausado ? '▶' : '⏸'}</span>{pausado ? 'Seguir' : 'Pausa'}</button>
        <button onClick={() => act(siguiente)}><span className="g">⏭</span>Saltar</button>
        <button onClick={() => act(masTiempo)} disabled={reps}><span className="g">+15</span>segundos</button>
      </div>
      <p className="sub" style={{ textAlign: 'center', fontSize: '.75rem', margin: '8px 0 0' }}>
        Deja la pantalla encendida: con la pantalla bloqueada iOS no garantiza el sonido.
      </p>

      {ficha && ejercicios.get(seg.ejercicioId) && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setFicha(false)}>
          <div className="card" style={{ width: '100%', margin: 12, maxHeight: '75%', overflowY: 'auto', paddingBottom: 'calc(14px + var(--safe-b))' }} onClick={(ev) => ev.stopPropagation()}>
            <div className="row sb">
              <h2 style={{ margin: 0 }}>{ejercicios.get(seg.ejercicioId)!.nombre}</h2>
              <button className="btn sm" onClick={() => setFicha(false)}>Cerrar</button>
            </div>
            <p className="sub">El cronómetro sigue corriendo mientras lees.</p>
            <FichaEjercicio e={ejercicios.get(seg.ejercicioId)!} />
          </div>
        </div>
      )}

      {menu && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)', display: 'flex', alignItems: 'flex-end' }}>
          <div className="card" style={{ width: '100%', margin: 12, paddingBottom: 'calc(14px + var(--safe-b))' }}>
            <h2 style={{ marginTop: 0 }}>Sesión en pausa</h2>
            <div className="row wrap" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <button className="btn pri" onClick={() => { ref.current = resume(ref.current, Date.now()); setMenu(false) }}>Seguir en la sesión</button>
              <button className="btn" onClick={() => { guardar(ref.current); onSalir() }}>Salir y retomar después</button>
              <button className="btn" onClick={terminarAhora}>Terminar y guardar lo hecho</button>
              <button className="btn danger" onClick={() => { void db.en_curso.delete('actual'); onSalir() }}>Descartar sesión</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function TEXTO_SEG(set: number, sets: number): string {
  return sets > 1 ? `SERIE ${set} DE ${sets}` : 'EN MARCHA'
}
