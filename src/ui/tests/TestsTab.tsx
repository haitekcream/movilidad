import { useState } from 'react'
import { BATERIA } from '../../core/tests/bateria'
import { margenDe } from '../../core/tests/estadistica'
import { fechaUltimoTest, ultimoResultadoPorTest } from '../../core/tests/resultados'
import { sugerirRutinas, zonasLimitadas } from '../../core/tests/sugerencias'
import { tocaTest } from '../../core/stats'
import { tituloRutina } from '../../core/types'
import { guardarAjuste, nuevoId } from '../../data/db'
import { useAjustes, useMapaEjercicios, useResultadosTest, useRutinas } from '../../data/hooks'
import type { Nav } from '../App'
import { condicionesPorDefecto } from './TestDetalle'

const f = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })
const DIA = 86_400_000

export function TestsTab({ nav }: { nav: Nav }) {
  const resultados = useResultadosTest()
  const ajustes = useAjustes()
  const rutinas = useRutinas()
  const mapa = useMapaEjercicios()
  const [preparando, setPreparando] = useState(false)
  const [cond, setCond] = useState(condicionesPorDefecto())

  if (!resultados || !rutinas) return null
  const ultimos = ultimoResultadoPorTest(resultados)
  const ultima = fechaUltimoTest(resultados)
  const toca = tocaTest(ultima, Date.now(), ajustes.recordatorioTestDias)
  const margenes = { margenCm: ajustes.margenCm, margenGrados: ajustes.margenGrados }
  const limitadas = zonasLimitadas(resultados, ajustes.referenciasTest, margenes)
  const { sugerencias, sinCobertura } = sugerirRutinas(limitadas.map((z) => z.zona), rutinas, mapa)

  function empezarBateria() {
    const orden = BATERIA.map((t) => t.id)
    nav.ir({ t: 'test', id: orden[0], lote: { id: nuevoId(), cond, orden } })
  }

  return (
    <>
      <h1>Tests de movilidad</h1>
      <div className="card aviso">
        <b>Orientativo, no es un diagnóstico</b>
        <p className="sub">
          Estos tests sirven para ver tu evolución. No sustituyen a una valoración profesional. Si algo te duele,
          pulsa «Me duele» y, si persiste, consulta a un fisioterapeuta.
        </p>
      </div>

      {ultima === null ? (
        <div className="card"><b>Aún no has hecho ningún test</b><p className="sub">Haz la batería una primera vez: será tu punto de partida.</p></div>
      ) : (
        <div className={`card ${toca ? 'aviso' : ''}`}>
          <b>{toca ? 'Toca repetir la batería' : 'Último test'}</b>
          <p className="sub">
            Hace {Math.floor((Date.now() - ultima) / DIA)} días ({new Date(ultima).toLocaleDateString('es-ES')}).
            Recordatorio cada {ajustes.recordatorioTestDias} días.
          </p>
        </div>
      )}

      {!preparando ? (
        <button className="btn pri block" onClick={() => setPreparando(true)}>Hacer la batería completa</button>
      ) : (
        <div className="card">
          <b>Condiciones de esta tanda</b>
          <p className="sub">Para comparar bien, repítelas parecidas cada vez: misma hora aproximada, mismo calentamiento breve, descalzo.</p>
          <label className="f">Hora aproximada</label>
          <select value={cond.horaAprox} onChange={(e) => setCond({ ...cond, horaAprox: e.target.value })}>
            {['mañana', 'mediodía', 'tarde', 'noche'].map((h) => <option key={h}>{h}</option>)}
          </select>
          <label className="row" style={{ margin: '10px 0' }}>
            <input type="checkbox" checked={cond.calentamiento} onChange={(e) => setCond({ ...cond, calentamiento: e.target.checked })} />
            <span>He hecho un calentamiento breve</span>
          </label>
          <label className="row" style={{ margin: '10px 0' }}>
            <input type="checkbox" checked={cond.descalzo} onChange={(e) => setCond({ ...cond, descalzo: e.target.checked })} />
            <span>Estoy descalzo</span>
          </label>
          <label className="f">Nota (opcional)</label>
          <input type="text" value={cond.nota} onChange={(e) => setCond({ ...cond, nota: e.target.value })} />
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn grow" onClick={() => setPreparando(false)}>Cancelar</button>
            <button className="btn pri grow" onClick={empezarBateria}>Empezar</button>
          </div>
        </div>
      )}

      <h2>Tests</h2>
      {BATERIA.map((t) => {
        const r = ultimos.get(t.id)
        return (
          <div key={t.id} className="card tap" onClick={() => nav.ir({ t: 'test', id: t.id })}>
            <div className="row sb">
              <div className="grow">
                <b>{t.nombre}</b>
                <p className="sub">
                  {r ? `Último: ${new Date(r.fecha).toLocaleDateString('es-ES')}` : 'Sin datos'}
                  {t.opcional ? ' · opcional' : ''}
                </p>
                {r && (
                  <p className="sub">
                    {t.mediciones
                      .filter((m) => r.lecturas[m.id])
                      .map((m) => {
                        const l = r.lecturas[m.id]
                        return `${m.etiqueta}: ${l.dolor ? 'dolor' : l.valor === null ? '—' : f(l.valor) + m.unidad}`
                      })
                      .join(' · ')}
                  </p>
                )}
              </div>
              <span className="sub">›</span>
            </div>
          </div>
        )
      })}

      <h2>Rutinas sugeridas</h2>
      <div className="card">
        {resultados.length === 0 ? (
          <p className="sub">Cuando hagas algún test, aquí verás tus zonas más limitadas y las rutinas de tu cuaderno que las trabajan.</p>
        ) : limitadas.length === 0 ? (
          <p className="sub">Ninguna medición con referencia queda por debajo de ella (con el margen de error). No hay zonas que reforzar según los tests.</p>
        ) : (
          <>
            <p className="sub">
              Zonas por debajo de la referencia: {limitadas.map((z) => z.zona).join(', ')}.
              Las referencias son orientativas: compárate sobre todo con tu evolución.
            </p>
            {limitadas.map((z) => (
              <details key={z.zona}>
                <summary className="sub">{z.zona}: por qué</summary>
                <ul className="lista">{z.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
              </details>
            ))}
            {sugerencias.slice(0, 5).map((s) => (
              <div key={s.rutina.id} className="row sb" style={{ marginTop: 8 }}>
                <div className="grow"><b>{tituloRutina(s.rutina)}</b><p className="sub">Trabaja: {s.zonas.join(', ')}</p></div>
                <button className="btn sm" onClick={() => nav.ir({ t: 'detalle', id: s.rutina.id })}>Ver</button>
              </div>
            ))}
            {sinCobertura.length > 0 && (
              <p className="aviso-txt" style={{ marginTop: 8 }}>
                Ninguna de tus rutinas trabaja: {sinCobertura.join(', ')}. No te propongo ninguna inventada.
              </p>
            )}
          </>
        )}
      </div>

      <h2>Márgenes y recordatorio</h2>
      <div className="card">
        <label className="f">Margen de error en distancias (cm)</label>
        <input type="text" inputMode="decimal" defaultValue={String(ajustes.margenCm)} onBlur={(e) => { const n = parseFloat(e.target.value.replace(',', '.')); if (n > 0) void guardarAjuste('margenCm', n) }} />
        <label className="f">Margen de error en ángulos (°)</label>
        <input type="text" inputMode="decimal" defaultValue={String(ajustes.margenGrados)} onBlur={(e) => { const n = parseFloat(e.target.value.replace(',', '.')); if (n > 0) void guardarAjuste('margenGrados', n) }} />
        <p className="sub">
          Los cambios menores que el margen se muestran como ruido, no como mejora. 1,5 cm y 5° son una convención tuya,
          provisional (hoy: ±{f(margenDe('cm', margenes))} cm y ±{f(margenDe('°', margenes))}°).
        </p>
        <label className="f">Recordar la batería cada (días)</label>
        <input type="text" inputMode="numeric" defaultValue={String(ajustes.recordatorioTestDias)} onBlur={(e) => { const n = parseInt(e.target.value, 10); if (n > 0) void guardarAjuste('recordatorioTestDias', n) }} />
      </div>
    </>
  )
}
