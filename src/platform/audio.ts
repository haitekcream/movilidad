/** Audio con Web Audio. En iOS hay que crearlo/reanudarlo dentro de un toque del usuario. */
let ctx: AudioContext | null = null

type AC = typeof AudioContext
function crear(): AudioContext | null {
  const W = window as unknown as { AudioContext?: AC; webkitAudioContext?: AC }
  const C = W.AudioContext ?? W.webkitAudioContext
  return C ? new C() : null
}

export function desbloquearAudio(): void {
  try {
    ctx ??= crear()
    if (!ctx) return
    if (ctx.state !== 'running') void ctx.resume()
    // Un pitido inaudible "abre" el audio en iOS
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    g.gain.value = 0.0001
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.02)
  } catch {
    /* sin audio */
  }
}

export type Pitido = 'aviso' | 'cambio' | 'fin'

export function pitido(tipo: Pitido): void {
  if (!ctx) return
  if (ctx.state !== 'running') void ctx.resume()
  const t0 = ctx.currentTime
  const tonos: Array<[number, number, number]> =
    tipo === 'aviso' ? [[880, 0, 0.12]] : tipo === 'cambio' ? [[1175, 0, 0.25]] : [[784, 0, 0.18], [988, 0.2, 0.18], [1319, 0.4, 0.4]]
  for (const [f, ini, dur] of tonos) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t0 + ini)
    g.gain.exponentialRampToValueAtTime(0.6, t0 + ini + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur)
    o.connect(g).connect(ctx.destination)
    o.start(t0 + ini)
    o.stop(t0 + ini + dur + 0.02)
  }
}

export function hablar(texto: string): void {
  if (!('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(texto)
    u.lang = 'es-ES'
    u.rate = 1
    window.speechSynthesis.speak(u)
  } catch {
    /* sin voz */
  }
}

export function callar(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}
