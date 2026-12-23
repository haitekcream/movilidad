import { useCallback, useEffect, useRef, useState } from 'react'
import { anguloRespecto, promedio, suavizar, type Vec3 } from '../../core/tests/angulo'
import type { MedicionDef, TestDef } from '../../core/tests/bateria'
import { r1 } from '../../core/tests/estadistica'
import { avanzar, CAPTURA_POR_DEFECTO, crearCaptura, type EstadoCaptura } from '../../core/tests/medicion'
import { valorDeIntentos, type LecturaSerie } from '../../core/tests/resultados'
import { desbloquearAudio, pitido } from '../../platform/audio'
import { escucharGravedad, pedirPermisoMovimiento, sensorDisponible } from '../../platform/sensor'
import { PantallaEncendida } from '../../platform/wakelock'

const INTENTOS = 3
const PAUSA_ENTRE_INTENTOS_SEG = 8

interface Props {
  test: TestDef
  med: MedicionDef
  onTerminar: (l: LecturaSerie) => void
  onCancelar: () => void
}

type Paso = 'permiso' | 'calibrar' | 'listo' | 'midiendo' | 'resumen'

/**
 * Medición con el móvil como inclinómetro: permiso -> calibración a 0° -> 3 intentos con
 * cuenta atrás, captura automática por estabilidad y pitidos -> mediana.
 * Se puede salir en cualquier momento con "Me duele" (se registra sin valor).
 */
export function Medidor({ test, med, onTerminar, onCancelar }: Props) {
  const [paso, setPaso] = useState<Paso>('permiso')
  const [aviso, setAviso] = useState('')
  const [angulo, setAngulo] = useState<number | null>(null)
  const [intentos, setIntentos] = useState<number[]>([])
  const [encadenar, setEncadenar] = useState(true)
  const [captura, setCaptura] = useState<EstadoCaptura | null>(null)
  const [espera, setEspera] = useState<number | null>(null)

  const g = useRef<Vec3 | null>(null)
  const cero = useRef<Vec3 | null>(null)
  const recientes = useRef<{ t: number; v: Vec3 }[]>([])
  const capRef = useRef<EstadoCaptura | null>(null)
  const intentosRef = useRef<number[]>([])
  const encadenarRef = useRef(true)
  const hasta = useRef<number | null>(null)
  const parar = useRef<(() => void) | null>(null)
  const wl = useRef<PantallaEncendida | null>(null)

  encadenarRef.current = encadenar

  const detener = useCallback(() => {
    parar.current?.()
    parar.current = null
    void wl.current?.liberar()
  }, [])

  useEffect(() => detener, [detener])

  const iniciarCaptura = useCallback(() => {
    capRef.current = crearCaptura(Date.now())
    setCaptura(capRef.current)
    hasta.current = null
    setEspera(null)
    setPaso('midiendo')
  }, [])

  // Bucle a 20 Hz con marcas de tiempo reales.
  useEffect(() => {
    if (paso === 'permiso' || paso === 'resumen') return
    const id = setInterval(() => {
      const ahora = Date.now()
      if (cero.current && g.current) setAngulo(anguloRespecto(cero.current, g.current))
      // Pausa entre intentos
      if (hasta.current !== null) {
        const resta = Math.ceil((hasta.current - ahora) / 1000)
        setEspera(resta)
        if (ahora >= hasta.current) iniciarCaptura()
        return
      }
      const cap = capRef.current
      if (paso !== 'midiendo' || !cap || !cero.current) return
      const a = g.current ? anguloRespecto(cero.current, g.current) : null
      const { estado, eventos } = avanzar(cap, ahora, a, CAPTURA_POR_DEFECTO)
      capRef.current = estado
      setCaptura(estado)
      for (const e of eventos) {
        if (e.tipo === 'tic') pitido('aviso')
        if (e.tipo === 'inicio') pitido('cambio')
        if (e.tipo === 'fin') pitido('fin')
      }
      if (estado.fase === 'hecho' && estado.valor !== null) {
        const nuevos = [...intentosRef.current, r1(estado.valor)]
        intentosRef.current = nuevos
        setIntentos(nuevos)
        capRef.current = null
        if (nuevos.length >= INTENTOS) {
          setPaso('resumen')
        } else if (encadenarRef.current) {
          hasta.current = ahora + PAUSA_ENTRE_INTENTOS_SEG * 1000
          setPaso('listo')
        } else {
          setPaso('listo')
        }
      } else if (estado.fase === 'timeout') {
        capRef.current = null
        setAviso('No se estabilizó el ángulo a tiempo. Vuelve a intentarlo o escribe el valor a mano.')
        setPaso('listo')
      }
    }, 50)
    return () => clearInterval(id)
  }, [paso, iniciarCaptura])

  async function activar() {
    desbloquearAudio()
    const p = await pedirPermisoMovimiento()
    if (p !== 'ok') {
      setAviso(
        p === 'denegado'
          ? 'Permiso denegado. En Ajustes de Safari activa "Movimiento y orientación" o escribe el valor a mano.'
          : 'Este dispositivo no tiene sensor de movimiento. Escribe el valor a mano.',
      )
      return
    }
    wl.current = new PantallaEncendida()
    void wl.current.activar()
    let visto = false
    parar.current = escucharGravedad((v, t) => {
      visto = true
      g.current = suavizar(g.current, v, 0.15)
      recientes.current = [...recientes.current.filter((r) => t - r.t < 1000), { t, v: g.current }]
    })
    setTimeout(() => {
      if (!visto) setAviso('No llegan datos del sensor. Escribe el valor a mano.')
    }, 1500)
    setAviso('')
    setPaso('calibrar')
  }

  function calibrar() {
    const m = promedio(recientes.current.map((r) => r.v))
    if (!m) {
      setAviso('Aún no hay lectura del sensor. Espera un segundo con el móvil quieto.')
      return
    }
    cero.current = m
    setAviso('')
    setPaso('listo')
  }

  function terminar() {
    detener()
    const valor = valorDeIntentos(intentos)
    onTerminar({ intentos, valor, metodo: 'sensor' })
  }

  function meDuele() {
    detener()
    onTerminar({ intentos: [], valor: null, metodo: 'sensor', dolor: true })
  }

  const sup = test.superficie === 'suelo' ? 'en el suelo, boca arriba' : 'contra la pared, con el borde largo en vertical'
  const fase = captura?.fase

  return (
    <div className="modal">
      <div className="modal-in">
        <div className="row sb">
          <h2 style={{ margin: 0 }}>{med.etiqueta}</h2>
          <button className="btn sm" onClick={() => { detener(); onCancelar() }}>Cerrar</button>
        </div>
        <p className="sub">{test.nombre}</p>

        {paso === 'permiso' && (
          <>
            <p>Voy a usar el sensor del móvil como inclinómetro. En iPhone te pedirá permiso.</p>
            <button className="btn pri block" onClick={activar} disabled={!sensorDisponible()}>Activar sensor</button>
          </>
        )}

        {paso === 'calibrar' && (
          <>
            <h2>1. Calibra a 0°</h2>
            <p>
              Apoya el móvil {sup}, en la misma orientación con la que lo llevarás sujeto al cuerpo, y déjalo quieto un segundo.
              Después pulsa Calibrar.
            </p>
            <div className="lectura">{angulo === null ? '—' : `${r1(angulo)}°`}</div>
            <button className="btn pri block" onClick={calibrar}>Calibrar (0°)</button>
          </>
        )}

        {(paso === 'listo' || paso === 'midiendo') && (
          <>
            <h2>2. Intento {Math.min(intentos.length + 1, INTENTOS)} de {INTENTOS}</h2>
            <p className="sub">Colócate y sujeta el móvil. Oirás pitidos en los últimos 3 s de la cuenta, uno al empezar a medir y otro al capturar.</p>
            <div className="lectura">
              {paso === 'midiendo' && fase === 'cuenta' && `Cuenta atrás…`}
              {paso === 'midiendo' && fase === 'buscando' && (angulo === null ? '—' : `${r1(angulo)}°`)}
              {paso === 'listo' && (espera !== null ? `Siguiente en ${espera} s` : 'Listo')}
            </div>
            {paso === 'midiendo' && fase === 'buscando' && <p className="sub">Mantén la posición quieta (variación menor de 1° durante 2 s).</p>}
            {intentos.length > 0 && <p className="sub">Guardados: {intentos.map((i) => `${i}°`).join(' · ')}</p>}
            {aviso && <p className="aviso-txt">{aviso}</p>}
            {paso === 'listo' && (
              <>
                <label className="row" style={{ margin: '8px 0' }}>
                  <input type="checkbox" checked={encadenar} onChange={(e) => setEncadenar(e.target.checked)} />
                  <span>Encadenar los intentos solo ({PAUSA_ENTRE_INTENTOS_SEG} s entre cada uno)</span>
                </label>
                <button className="btn pri block" onClick={() => { hasta.current = null; setAviso(''); iniciarCaptura() }}>
                  Empezar cuenta atrás de {CAPTURA_POR_DEFECTO.cuentaSeg} s
                </button>
              </>
            )}
            {paso === 'midiendo' && (
              <button className="btn block" onClick={() => { capRef.current = null; hasta.current = null; setPaso('listo') }}>Cancelar este intento</button>
            )}
          </>
        )}

        {paso === 'resumen' && (
          <>
            <h2>3. Resultado</h2>
            <p>Intentos: {intentos.map((i) => `${i}°`).join(' · ')}</p>
            <div className="lectura">{valorDeIntentos(intentos)}°</div>
            <p className="sub">Valor guardado = mediana de los {INTENTOS} intentos.</p>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn grow" onClick={() => { intentosRef.current = []; setIntentos([]); setPaso('listo') }}>Repetir</button>
              <button className="btn pri grow" onClick={terminar}>Aceptar</button>
            </div>
          </>
        )}

        {paso === 'permiso' && aviso && <p className="aviso-txt">{aviso}</p>}

        <button className="btn danger block" style={{ marginTop: 18 }} onClick={meDuele}>Me duele · parar</button>
        <p className="sub" style={{ marginTop: 6 }}>
          Registra el test sin valor. Si el dolor persiste, consulta a un fisioterapeuta.
        </p>
      </div>
    </div>
  )
}
