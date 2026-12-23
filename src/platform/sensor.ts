import type { Vec3 } from '../core/tests/angulo'

/**
 * Acceso al acelerómetro (DeviceMotion). En iOS hay que pedir permiso DESPUÉS de un toque
 * del usuario. Se usa accelerationIncludingGravity: contiene la gravedad, que es lo que
 * necesita el inclinómetro.
 */
type ConPermiso = { requestPermission?: () => Promise<'granted' | 'denied'> }

export type EstadoPermiso = 'ok' | 'denegado' | 'no_disponible'

export function sensorDisponible(): boolean {
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window
}

export async function pedirPermisoMovimiento(): Promise<EstadoPermiso> {
  if (!sensorDisponible()) return 'no_disponible'
  const ctor = DeviceMotionEvent as unknown as ConPermiso
  if (typeof ctor.requestPermission === 'function') {
    try {
      return (await ctor.requestPermission()) === 'granted' ? 'ok' : 'denegado'
    } catch {
      return 'denegado'
    }
  }
  return 'ok'
}

/** Escucha el vector de gravedad (en m/s²) del móvil. Devuelve la función para parar. */
export function escucharGravedad(cb: (g: Vec3, t: number) => void): () => void {
  const h = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity
    if (!a || a.x == null || a.y == null || a.z == null) return
    cb({ x: a.x, y: a.y, z: a.z }, Date.now())
  }
  window.addEventListener('devicemotion', h)
  return () => window.removeEventListener('devicemotion', h)
}
