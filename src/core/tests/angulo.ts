/**
 * Ángulo a partir del vector de gravedad.
 *
 * No se usan ángulos de Euler (alfa/beta/gamma), que dan saltos cerca de la vertical.
 * Se mide el ángulo entre el vector de gravedad actual y el vector de referencia
 * capturado en la calibración (el móvil en posición "0°"). Es una rotación pura:
 * sirve de 0° a 180° y no depende de cómo cada sistema signe los ejes.
 * Lo que no ve es un giro alrededor de la propia vertical (la gravedad no cambia).
 */
export interface Vec3 {
  x: number
  y: number
  z: number
}

const RAD = 180 / Math.PI

export function norma(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z)
}

/** Ángulo en grados (0..180) entre dos vectores. NaN si alguno es nulo. */
export function anguloEntre(a: Vec3, b: Vec3): number {
  if (norma(a) < 1e-6 || norma(b) < 1e-6) return NaN
  const cx = a.y * b.z - a.z * b.y
  const cy = a.z * b.x - a.x * b.z
  const cz = a.x * b.y - a.y * b.x
  const cruz = Math.hypot(cx, cy, cz)
  const punto = a.x * b.x + a.y * b.y + a.z * b.z
  return Math.atan2(cruz, punto) * RAD
}

/** Ángulo respecto a la calibración (el vector `cero`, ya promediado). */
export function anguloRespecto(cero: Vec3, g: Vec3): number {
  return anguloEntre(cero, g)
}

/** Filtro exponencial sobre el vector de gravedad (alfa pequeño = más suave). */
export function suavizar(previo: Vec3 | null, nuevo: Vec3, alfa = 0.2): Vec3 {
  if (!previo) return { ...nuevo }
  return {
    x: previo.x + alfa * (nuevo.x - previo.x),
    y: previo.y + alfa * (nuevo.y - previo.y),
    z: previo.z + alfa * (nuevo.z - previo.z),
  }
}

export function promedio(vs: Vec3[]): Vec3 | null {
  if (vs.length === 0) return null
  const s = vs.reduce((a, v) => ({ x: a.x + v.x, y: a.y + v.y, z: a.z + v.z }), { x: 0, y: 0, z: 0 })
  return { x: s.x / vs.length, y: s.y / vs.length, z: s.z / vs.length }
}
