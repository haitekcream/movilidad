// Herramienta de desarrollo: recorre la fase 2 (tests de movilidad) con un sensor simulado.
// Uso: node scripts/capturas-tests.mjs <carpeta>   (con `vite preview --port 4173` en marcha)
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
page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()) })
await page.goto(process.env.URL ?? 'http://localhost:4173/')
await page.getByRole('button', { name: /Ajustes/ }).click()
await page.locator('input[type=file]').setInputFiles(resolve('datos/rutinas.json'))
await page.getByText(/Importado/).waitFor()

// Sensor simulado: eventos devicemotion a 50 Hz con el vector de gravedad de window.__g
await page.evaluate(() => {
  window.__g = { x: 0, y: -9.81, z: 0 }
  setInterval(() => {
    const e = new Event('devicemotion')
    e.accelerationIncludingGravity = { ...window.__g }
    window.dispatchEvent(e)
  }, 20)
  window.__giro = (grados) => {
    const r = (grados * Math.PI) / 180
    window.__g = { x: 0, y: -9.81 * Math.cos(r), z: -9.81 * Math.sin(r) }
  }
})

await page.getByRole('button', { name: /Tests/ }).click()
await page.screenshot({ path: `${out}/tests-1-inicio.png`, fullPage: false })

// Test de isquios
await page.locator('.card.tap b', { hasText: 'Isquios: extensión activa de rodilla' }).first().click()
await page.screenshot({ path: `${out}/tests-2-ficha.png` })

await page.getByRole('button', { name: 'Medir con el móvil' }).first().click()
await page.getByRole('button', { name: 'Activar sensor' }).click()
await page.getByRole('button', { name: /Calibrar/ }).waitFor()
await page.screenshot({ path: `${out}/tests-3-calibrar.png` })
await page.getByRole('button', { name: /Calibrar/ }).click()
await page.evaluate(() => window.__giro(10))
await page.getByRole('button', { name: /Empezar cuenta atrás/ }).click()
// Se mueve durante la cuenta atrás y se queda quieto en 35° (±0,2° de ruido)
await page.waitForTimeout(2500)
await page.evaluate(() => window.__giro(20))
await page.waitForTimeout(3500)
await page.screenshot({ path: `${out}/tests-4-midiendo.png` })
let k = 0
const ruido = setInterval(() => page.evaluate((v) => window.__giro(v), 35 + (k++ % 2 ? 0.2 : -0.2)).catch(() => {}), 100)
await page.getByText(/Siguiente en/).waitFor({ timeout: 15000 })
console.log('intento 1 capturado:', await page.getByText(/Guardados/).innerText())
// Los intentos 2 y 3 se encadenan solos
await page.getByRole('heading', { name: '3. Resultado' }).waitFor({ timeout: 60000 })
clearInterval(ruido)
await page.screenshot({ path: `${out}/tests-5-resumen.png` })
console.log('resumen:', (await page.locator('.lectura').innerText()), '|', await page.locator('.modal-in p').nth(1).innerText())
await page.getByRole('button', { name: 'Aceptar' }).click()
await page.screenshot({ path: `${out}/tests-6-valor.png` })

// Derecha a mano, guardar
await page.getByPlaceholder('A mano (°)').nth(1).fill('27,5')
await page.getByRole('button', { name: 'Guardar' }).click()
await page.getByText('Último:').first().waitFor()
console.log('lista tras guardar:', await page.locator('.card.tap').nth(1).innerText())

// Segundo resultado para tener evolución (a mano) y comprobar ruido/cambio
await page.locator('.card.tap b', { hasText: 'Isquios: extensión activa de rodilla' }).first().click()
await page.getByPlaceholder('A mano (°)').nth(0).fill('33')
await page.getByPlaceholder('A mano (°)').nth(1).fill('22')
console.log('cambio:', (await page.locator('.card p.sub').allInnerTexts()).filter((t) => /error de medida|respecto/.test(t)).join(' || '))
await page.getByRole('button', { name: 'Guardar' }).click()
await page.locator('.card.tap b', { hasText: 'Isquios: extensión activa de rodilla' }).first().click()
await page.getByRole('heading', { name: 'Evolución' }).scrollIntoViewIfNeeded()
await page.screenshot({ path: `${out}/tests-7-evolucion.png` })

// Me duele en rotación de cadera
await page.getByRole('button', { name: /Tests/ }).first().click().catch(() => {})
await page.locator('.card.tap b', { hasText: 'Rotación de cadera sentado' }).first().click()
page.once('dialog', (d) => d.accept())
await page.getByRole('button', { name: /Me duele/ }).first().click()
await page.getByText(/sin valor por dolor/).waitFor()
await page.screenshot({ path: `${out}/tests-8-dolor.png` })
await page.getByRole('button', { name: /Volver a los tests/ }).click()
await page.screenshot({ path: `${out}/tests-9-lista.png`, fullPage: true })

// Fichas de otros tests
for (const [n, f] of [['Tobillo: rodilla a pared', 'tobillo'], ['Overhead squat con pica', 'ohs'], ['Flexión de hombro tumbado', 'flexhombro']]) {
  await page.locator('.card.tap b', { hasText: n }).first().click()
  await page.screenshot({ path: `${out}/tests-10-${f}.png` })
  await page.getByRole('button', { name: /Tests/ }).first().click()
}
console.log('ERRORES:', errores.length ? errores : 'ninguno')
await browser.close()
