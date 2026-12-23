// Herramienta de desarrollo: comprueba la rutina aleatoria. Uso: node scripts/capturas-aleatoria.mjs <carpeta>
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const out = resolve(process.argv[2] ?? 'capturas')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge' })
const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark', locale: 'es-ES' })
const page = await ctx.newPage()
const errores = []
page.on('pageerror', (e) => errores.push(String(e)))
await page.clock.install({ time: new Date('2026-04-08T10:00:00') })
await page.goto(process.env.URL ?? 'http://localhost:4173/')
await page.getByRole('button', { name: /Ajustes/ }).click()
await page.locator('input[type=file]').setInputFiles(resolve('datos/rutinas.json'))
await page.getByText(/Importado/).waitFor()
await page.getByRole('button', { name: /Inicio/ }).click()
await page.getByText('Rutina aleatoria').click()
for (const m of [7, 15, 20]) {
  await page.getByText(`${m} min`, { exact: true }).click()
  console.log(m, '->', await page.locator('p.sub').nth(1).innerText())
  await page.screenshot({ path: `${out}/aleatoria-${m}.png` })
}
const antes = await page.locator('.card b').allInnerTexts()
await page.getByRole('button', { name: /Otra distinta/ }).click()
const despues = await page.locator('.card b').allInnerTexts()
console.log('cambia al pulsar "Otra":', antes.join() !== despues.join())
await page.getByRole('button', { name: /Empezar/ }).click()
await page.clock.fastForward(6000)
console.log('Reproductor arranca:', await page.locator('.nombre').innerText(), await page.locator('.reloj').innerText())
console.log('ERRORES:', errores.length ? errores : 'ninguno')
await browser.close()
