import { useState } from 'react'
import { pasosDePlan } from '../core/rutina'
import type { ResumenSesion, TimerState } from '../core/timer'
import { tituloRutina, type Rutina } from '../core/types'
import { useAjustes, useEnCurso, useMapaEjercicios, useRutinas } from '../data/hooks'
import { desbloquearAudio } from '../platform/audio'
import { Ajustes } from './Ajustes'
import { Aleatoria } from './Aleatoria'
import { DetalleRutina } from './DetalleRutina'
import { EditorRutina } from './EditorRutina'
import { Ejercicios } from './Ejercicios'
import { FinSesion } from './FinSesion'
import { Historial } from './Historial'
import { Inicio } from './Inicio'
import { Reproductor } from './Reproductor'
import { Rutinas } from './Rutinas'
import { TestDetalle, type Lote } from './tests/TestDetalle'
import { TestsTab } from './tests/TestsTab'

export type Tab = 'inicio' | 'rutinas' | 'ejercicios' | 'tests' | 'historial' | 'ajustes'

export type Vista =
  | { t: 'tabs' }
  | { t: 'detalle'; id: string }
  | { t: 'editor'; id: string | null }
  | { t: 'aleatoria' }
  | { t: 'test'; id: string; lote?: Lote }
  | { t: 'player'; rutinaId: string; retomar: boolean; rutina?: Rutina }
  | { t: 'fin'; rutinaId: string; rutinaNombre: string; resumen: ResumenSesion }

export interface Nav {
  ir: (v: Vista) => void
  tab: (t: Tab) => void
  empezar: (rutinaId: string, retomar?: boolean, rutina?: Rutina) => void
}

const TABS: Array<[Tab, string, string]> = [
  ['inicio', '🏠', 'Inicio'],
  ['rutinas', '📋', 'Rutinas'],
  ['ejercicios', '🤸', 'Ejercicios'],
  ['tests', '📐', 'Tests'],
  ['historial', '📅', 'Historial'],
  ['ajustes', '⚙️', 'Ajustes'],
]

export function App() {
  const [tab, setTab] = useState<Tab>('inicio')
  const [vista, setVista] = useState<Vista>({ t: 'tabs' })
  const rutinas = useRutinas()
  const mapaEj = useMapaEjercicios()
  const ajustes = useAjustes()
  const enCurso = useEnCurso()

  const nav: Nav = {
    ir: setVista,
    tab: (t) => { setTab(t); setVista({ t: 'tabs' }) },
    empezar: (rutinaId, retomar = false, rutina) => {
      desbloquearAudio() // primer toque: desbloquea el audio en iOS
      setVista({ t: 'player', rutinaId, retomar, rutina })
    },
  }
  const volver = () => setVista({ t: 'tabs' })

  if (vista.t === 'player') {
    const r = vista.rutina ?? rutinas?.find((x) => x.id === vista.rutinaId)
    let pasos = r ? pasosDePlan(r, mapaEj) : []
    let inicial: TimerState | undefined
    if (vista.retomar && enCurso) {
      pasos = enCurso.pasos
      inicial = enCurso.timer
    }
    if (!r && !inicial) return <div className="main">Cargando…</div>
    return (
      <Reproductor
        pasos={pasos}
        rutinaId={vista.rutinaId}
        rutinaNombre={r ? tituloRutina(r) : (enCurso?.rutinaNombre ?? '')}
        ajustes={ajustes}
        ejercicios={mapaEj}
        inicial={inicial}
        onSalir={volver}
        onTerminar={(resumen) => setVista({ t: 'fin', rutinaId: vista.rutinaId, rutinaNombre: r ? tituloRutina(r) : (enCurso?.rutinaNombre ?? 'Rutina'), resumen })}
      />
    )
  }

  if (vista.t === 'fin') {
    return (
      <div className="app"><div className="main">
        <FinSesion rutinaId={vista.rutinaId} rutinaNombre={vista.rutinaNombre} resumen={vista.resumen} onCerrar={() => nav.tab('historial')} />
      </div></div>
    )
  }

  return (
    <div className="app">
      <div className="main">
        {vista.t === 'detalle' && <DetalleRutina id={vista.id} nav={nav} />}
        {vista.t === 'aleatoria' && <Aleatoria nav={nav} />}
        {vista.t === 'test' && <TestDetalle key={vista.id} id={vista.id} lote={vista.lote} nav={nav} />}
        {vista.t === 'editor' && <EditorRutina id={vista.id} nav={nav} />}
        {vista.t === 'tabs' && tab === 'inicio' && <Inicio nav={nav} />}
        {vista.t === 'tabs' && tab === 'rutinas' && <Rutinas nav={nav} />}
        {vista.t === 'tabs' && tab === 'ejercicios' && <Ejercicios />}
        {vista.t === 'tabs' && tab === 'tests' && <TestsTab nav={nav} />}
        {vista.t === 'tabs' && tab === 'historial' && <Historial />}
        {vista.t === 'tabs' && tab === 'ajustes' && <Ajustes />}
      </div>
      {vista.t === 'tabs' && (
        <nav className="tabs">
          {TABS.map(([k, ico, nombre]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              <span className="ico">{ico}</span>{nombre}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}
