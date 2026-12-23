/** Screen Wake Lock: se vuelve a pedir al regresar a la app (iOS lo libera al ocultarla). */
interface Sentinel {
  release(): Promise<void>
}
type WL = { request(t: 'screen'): Promise<Sentinel> }

export class PantallaEncendida {
  private s: Sentinel | null = null
  private activo = false
  private onVis = () => {
    if (this.activo && document.visibilityState === 'visible') void this.pedir()
  }

  get soportado(): boolean {
    return 'wakeLock' in navigator
  }

  async activar(): Promise<void> {
    this.activo = true
    document.addEventListener('visibilitychange', this.onVis)
    await this.pedir()
  }

  private async pedir(): Promise<void> {
    if (!this.soportado) return
    try {
      this.s = await (navigator as unknown as { wakeLock: WL }).wakeLock.request('screen')
    } catch {
      this.s = null
    }
  }

  async liberar(): Promise<void> {
    this.activo = false
    document.removeEventListener('visibilitychange', this.onVis)
    try {
      await this.s?.release()
    } catch {
      /* ya liberado */
    }
    this.s = null
  }
}
