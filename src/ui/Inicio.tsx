import { duracionRutinaSeg, formatoMin } from '../core/rutina'
import { racha, sugerirRutina, tocaTest } from '../core/stats'
import { fechaUltimoTest } from '../core/tests/resultados'
import { tituloRutina } from '../core/types'
import { useAjustes, useEnCurso, useMapaEjercicios, useResultadosTest, useRutinas, useSesiones } from '../data/hooks'
import type { Nav } from './App'

export function Inicio({ nav }: { nav: Nav }) {
  const rutinas = useRutinas()
  const sesiones = useSesiones()
  const ajustes = useAjustes()
  const mapa = useMapaEjercicios()
  const enCurso = useEnCurso()
  const resultadosTest = useResultadosTest()

  if (!rutinas || !sesiones) return null
  const toca = tocaTest(fechaUltimoTest(resultadosTest ?? []), Date.now(), ajustes.recordatorioTestDias)
  const sugerida = sugerirRutina(rutinas, sesiones)
  const ultima = sesiones[0]
  const r = racha(sesiones, Date.now())

  return (
    <>
      <h1>Hola 👋</h1>

      {enCurso && (
        <div className="card aviso">
          <b>Tienes una sesión a medias</b>
          <p className="sub">{enCurso.rutinaNombre} · guardada {new Date(enCurso.guardado).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</p>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn pri grow" onClick={() => nav.empezar(enCurso.rutinaId, true)}>Retomar</button>
          </div>
        </div>
      )}

      {rutinas.length === 0 ? (
        <div className="card">
          <b>Aún no hay rutinas</b>
          <p className="sub">Importa tu archivo rutinas.json desde Ajustes o crea una rutina nueva.</p>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn pri grow" onClick={() => nav.tab('ajustes')}>Ir a Ajustes</button>
            <button className="btn grow" onClick={() => nav.ir({ t: 'editor', id: null })}>Crear rutina</button>
          </div>
        </div>
      ) : (
        sugerida && (
          <div className="card">
            <div className="sub">Rutina sugerida</div>
            <h2 style={{ margin: '2px 0 4px' }}>{tituloRutina(sugerida)}</h2>
            <p className="sub">
              {sugerida.pasos.length} ejercicios · ~{formatoMin(duracionRutinaSeg(sugerida, mapa, ajustes))}
              {ultima && sesiones.some((s) => s.rutinaId === sugerida.id) ? '' : ' · aún sin hacer'}
            </p>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn pri grow" onClick={() => nav.empezar(sugerida.id)}>▶ Empezar</button>
              <button className="btn" onClick={() => nav.ir({ t: 'detalle', id: sugerida.id })}>Ver</button>
            </div>
          </div>
        )
      )}

      {toca && (
        <div className="card aviso tap" onClick={() => nav.tab('tests')}>
          <b>📐 Toca repetir los tests de movilidad</b>
          <p className="sub">Hace más de {ajustes.recordatorioTestDias} días desde el último. Toca para abrirlos.</p>
        </div>
      )}

      <div className="card tap" onClick={() => nav.ir({ t: 'aleatoria' })}>
        <div className="row sb">
          <div><b>🎲 Rutina aleatoria</b><p className="sub">De 7, 15 o 20 min, parecida a las tuyas</p></div>
          <span className="sub">›</span>
        </div>
      </div>

      <div className="card">
        <div className="row sb">
          <div>
            <div className="sub">Última sesión</div>
            {ultima ? (
              <>
                <b>{ultima.rutinaNombre}</b>
                <p className="sub">
                  {new Date(ultima.fecha).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
                  {' · '}{Math.round(ultima.duracionRealSeg / 60)} min
                  {ultima.sensacion ? ` · sensación ${ultima.sensacion}/5` : ''}
                </p>
              </>
            ) : (
              <p className="sub">Todavía ninguna.</p>
            )}
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800 }}>{r}</div>
            <div className="sub">{r === 1 ? 'día de racha' : 'días de racha'}</div>
          </div>
        </div>
      </div>
    </>
  )
}
