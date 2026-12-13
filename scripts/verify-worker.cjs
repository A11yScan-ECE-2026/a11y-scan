const assert = require('node:assert/strict')
const http = require('node:http')
const { once } = require('node:events')
const { chromium } = require('playwright')
const create = require('../server')
const openWorkerQueue = require('../worker-queue')

async function verify() {
  const site = process.env.TEST_SITE_URL || 'http://test-site'
  const queue = openWorkerQueue({ ...process.env, REDIS_URL: process.env.REDIS_URL || 'redis://redis:6379' })
  const server = http.createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const app = create(':memory:', undefined, { APP_URL: origin }, queue)
  server.on('request', app)
  let browser
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
    const page = await browser.newPage()
    page.setDefaultTimeout(45000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(origin)
    await page.fill('#email', 'verification@example.org')
    await page.fill('#password', 'Test-Local-2026')
    await page.click('#register')
    await page.fill('#name', 'Recettes')
    await page.click('#new button')
    await page.waitForSelector('#projects option', { state: 'attached' })
    await page.getByText('Tableau de bord', {exact:true}).click()
    await page.getByLabel('Adresse du site').fill('https://localhost.local/')
    await page.getByRole('button', { name: 'Lancer l’audit' }).click()
    await page.getByText('Utilisez un domaine web public en HTTP ou HTTPS, sans identifiants ni port personnalisé.').waitFor()
    await page.getByLabel('Adresse du site').fill(site + '/')
    await page.getByRole('button', { name: 'Lancer l’audit' }).click()
    await page.getByText('Terminé · 100 %').waitFor()
    await page.getByText('90/100').first().waitFor()
    let audit = await page.evaluate(() => fetch('/api/audits/1').then(response => response.json()))
    assert.equal(audit.mode, 'worker')
    assert.equal(audit.result.pages.length, 1)
    assert.ok(audit.result.pages[0].errors.some(issue => issue.wcag === '1.1.1' && issue.image))
    await page.getByText('Voir', { exact: true }).first().click()
    await page.getByAltText('Capture de l’élément signalé').waitFor()
    const download = page.waitForEvent('download')
    await page.getByText('Exporter le rapport PDF').click()
    const pdf = await download
    assert.ok(require('node:fs').statSync(await pdf.path()).size > 10000)
    await page.getByLabel('Adresse du site').fill(site + '/fixed.html')
    await page.getByRole('button', { name: 'Lancer l’audit' }).click()
    await page.getByText('100/100').first().waitFor()
    audit = await page.evaluate(() => fetch('/api/audits/2').then(response => response.json()))
    assert.equal(audit.result.errors.length, 0)
    app.locals.db.prepare('UPDATE users SET pro = 1').run()
    await page.getByLabel('Adresse du site').fill(site + '/')
    await page.getByRole('button', { name: 'Lancer l’audit' }).click()
    await page.getByText('Terminé · 100 %').waitFor()
    audit = await page.evaluate(() => fetch('/api/audits/3').then(response => response.json()))
    assert.ok(audit.result.pages.length > 1)
    assert.ok(audit.result.skippedByRobots.includes(site + '/private/secret.html'))
    assert.deepEqual(errors, [])
    console.log('Audit réel via Redis et Playwright, capture, PDF, correction 90 → 100 et robots.txt vérifiés.')
  } finally {
    await browser?.close()
    server.close()
    await queue.close()
    app.locals.db.close()
  }
}

verify().catch(error => {
  console.error(error)
  process.exitCode = 1
})
