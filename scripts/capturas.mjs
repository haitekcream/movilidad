// Herramienta de desarrollo: capturas a tamaño iPhone con Edge. Uso: node scripts/capturas.mjs <carpeta-salida>
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const out = resolve(process.argv[2] ?? 'capturas')
mkdirSync(out, { recursive: true })
const url = process.env.URL ?? 'http://localhost:4173/'

const browser = await chromium.launch({ channel: 'msedge' })
const ctx = await browser.newContext({
  viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  colorScheme: process.env.ESQUEMA ?? 'dark', locale: 'es-ES',
})
const page = await ctx.newPage()
const errores = []
page.on('pageerror', (e) => errores.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errores.push(m.text()))
await page.clock.install({ time: new Date('2026-04-08T10:00:00') })
await page.goto(url)
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` })

await page.getByRole('button', { name: /Ajustes/ }).click()
await page.locator('input[type=file]').setInputFiles(resolve('datos/rutinas.json'))
await page.getByText(/Importado/).waitFor()
await shot('1-ajustes')
console.log('IMPORT:', await page.getByText(/Importado/).innerText())

await page.getByRole('button', { name: /Inicio/ }).click()
await shot('2-inicio')
await page.getByRole('button', { name: /Rutinas/ }).click()
await shot('3-rutinas')
await page.locator('.card.tap').first().click()
await shot('4-detalle')

// Reproductor: Rutina 1 tiene "Cross Prayer" por lados
await page.getByRole('button', { name: /Empezar/ }).click()
await shot('5-player-prep')
await page.clock.fastForward(5_500)
await shot('6-player-trabajo-izq')
await page.clock.fastForward(60_000)
await shot('7-player-transicion-lado')
await page.clock.fastForward(3_000)
await shot('8-player-derecha')
// Simula app suspendida: salto de 10 minutos de golpe
await page.clock.fastForward(10 * 60_000)
await shot('9-player-tras-suspension')
await page.getByRole('button', { name: /Pausa/ }).click()
await shot('10-player-pausa')
await page.getByRole('button', { name: /Salir/ }).click()
await shot('11-player-menu')
await page.getByRole('button', { name: /Terminar y guardar/ }).click()
await shot('12-fin')
await page.getByRole('button', { name: /Sensación 5/ }).click()
await page.getByRole('button', { name: /Guardar sesión/ }).click()
await shot('13-historial')
await page.getByRole('button', { name: /Ejercicios/ }).click()
await shot('14-ejercicios')
await page.getByRole('button', { name: /Rutinas/ }).click()
await page.locator('.card.tap').first().click()
await page.getByRole('button', { name: /Editar/ }).click()
await shot('15-editor')
await page.getByRole('button', { name: 'Cancelar' }).click()
await page.getByRole('button', { name: 'Volver' }).click()
await page.getByRole('button', { name: /Inicio/ }).click()
// Retomar sesión: empezar, salir, volver
await page.getByRole('button', { name: /Empezar/ }).click()
await page.clock.fastForward(20_000)
await page.getByRole('button', { name: /Salir/ }).click()
await page.getByRole('button', { name: /retomar después/ }).click()
await page.clock.fastForward(30 * 60_000) // 30 min cerrada: no debe avanzar
await shot('16-inicio-retomar')
await page.getByRole('button', { name: /^Retomar/ }).click()
await shot('17-retomada')
console.log('RETOMADA:', await page.locator('.reloj').innerText(), '(debe seguir ~0:45 de Cross Prayer izq, en pausa)')

console.log('ERRORES CONSOLA:', errores.length ? errores : 'ninguno')
await browser.close()
