import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const backend = createRequire(new URL('../../server/server.js', import.meta.url))
const mongoose = backend('mongoose')
const express = backend('express')
const Incident = backend('./models/Incident')

async function serve(app, t) {
  const listener = app.listen(0, '127.0.0.1')
  t.after(() => {
    listener.close()
  })
  await once(listener, 'listening')
  return 'http://127.0.0.1:' + listener.address().port
}

test('compiled IncidentFlow against isolated Express and MongoDB', async (t) => {
  const db = 'incidentflow_ui_' + randomUUID().replaceAll('-', '')
  await mongoose.connect('mongodb://127.0.0.1:27017/' + db)
  t.after(async () => {
    try {
      if (mongoose.connection.name === db) await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })
  assert.equal(mongoose.connection.name, db)
  const client = express()
  client.use(express.static(resolve('dist')))
  client.use((req, res) => res.sendFile(resolve('dist/index.html')))
  const origin = await serve(client, t)
  process.env.CLIENT_ORIGIN = origin
  const base = await serve(backend('./server'), t)
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  t.after(() => browser.close())
  const context = await browser.newContext({ serviceWorkers: 'block' })
  // All requests go to the two temporary loopback listeners or are blocked.
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/api/'))
      return route.continue({ url: base + url.pathname + url.search })
    return url.origin === origin ? route.continue() : route.abort()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const go = (path) => page.goto(origin + path)
  const text = (value) => page.getByText(value, { exact: true }).first()
  const click = (value) => text(value).click()
  const see = (value) => text(value).waitFor()
  const submit = () => page.locator('button[type=submit]').click()
  const status = () => page.locator('dialog select')
  const notes = () => page.locator('dialog textarea')
  const conflict =
    'This incident changed. Reload the latest incident information before saving again.'
  const fixture = {
    title: 'VPN timeout',
    description: 'Investigation',
    category: 'Network',
    reportedBy: 'QA',
    priority: 'High',
  }

  await t.test('empty, oversize filtered page and last-row deletion', async () => {
    await go('/incidents?page=99')
    await page.waitForURL(origin + '/incidents')
    await see('No incidents yet')
    await Incident.create(Array.from({ length: 11 }, (_, i) => ({ ...fixture, title: 'VPN ' + i })))
    await go('/incidents?category=Network&page=99')
    await page.waitForURL('**/incidents?category=Network&page=2')
    await see('Page 2 of 2')
    await page.locator('button[aria-label^="Delete "]').click()
    await click('Delete incident')
    await page.waitForURL('**/incidents?category=Network')
    await see('Page 1 of 1')
    assert.equal(await Incident.countDocuments(), 10)
    await page.getByLabel('Search title and description').fill('VPN')
    await page.waitForURL('**/*search=VPN')
    await page.getByLabel('priority', { exact: true }).selectOption('Low')
    await see('No matching incidents')
    await click('Clear filters')
    await see('1–10 of 10 incidents')
  })

  await click('New incident')
  const field = (name) => page.locator('[name=' + name + ']')
  await field('title').fill('Browser test')
  await field('description').fill('Service interruption')
  for (const key of ['reportedBy', 'assignedTo']) {
    await field(key).fill('x'.repeat(101))
    await submit()
    await see('Use at most 100 characters.')
    await field(key).fill('QA')
  }
  await submit()
  await see('Incident details')
  const detail = page.url()

  await t.test('two editor snapshots and a stale status dialog both detect conflicts', async () => {
    const other = await context.newPage()
    await other.goto(detail + '/edit')
    await other.locator('[name=title]').fill('Stale title')
    await click('Edit')
    await field('title').fill('Saved title')
    await submit()
    await see('Saved title')
    await other.locator('button[type=submit]').click()
    await other.getByText(conflict, { exact: true }).first().waitFor()
    await other.reload()
    await other.locator('[name=title]').waitFor()
    assert.equal(await other.locator('[name=title]').inputValue(), 'Saved title')
    await click('Update status')
    await status().selectOption('In Progress')
    await other.locator('[name=assignedTo]').fill('New owner')
    await other.locator('button[type=submit]').click()
    await other.getByText('New owner', { exact: true }).waitFor()
    await submit()
    await page.locator('dialog').getByText(conflict).waitFor()
    await other.close()
    await page.reload()
    await see('New owner')
    await see('Open')
  })

  await t.test('fresh resolution in dialog and editor, restricted reopening', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await click('Update status')
    await status().selectOption('Resolved')
    await notes().fill('x'.repeat(2001))
    await submit()
    await see('Use at most 2000 characters.')
    await notes().fill('First repair')
    await submit()
    await see('First repair')
    await click('Update status')
    await status().waitFor()
    assert.deepEqual(await status().locator('option').allTextContents(), ['Resolved', 'Open'])
    await status().selectOption('Open')
    await submit()
    await see('Open')
    await click('Update status')
    await status().selectOption('Resolved')
    assert.equal(await notes().inputValue(), '')
    await submit()
    await see('Enter resolution notes to resolve this incident.')
    await click('Cancel')
    await click('Edit')
    await field('status').selectOption('Resolved')
    assert.equal(await field('resolutionNotes').inputValue(), '')
    await submit()
    await see('Enter resolution notes to resolve this incident.')
    await field('resolutionNotes').fill('Second repair')
    await submit()
    await see('Second repair')
    await click('Edit')
    await field('status').waitFor()
    assert.deepEqual(await field('status').locator('option').allTextContents(), [
      'Resolved',
      'Open',
    ])
    await field('status').selectOption('Open')
    await submit()
    await see('Open')
    await click('Delete')
    await click('Delete incident')
    await see('Page 1 of 1')
    await page.goto(detail)
    await see('Incident not found')
  })
  await go('/')
  await see('Recent incidents')
  await page.route('**/api/stats', (r) => r.abort(), { times: 1 })
  await page.getByLabel('Refresh dashboard').click()
  await click('Try again')
  await see('Recent incidents')
  assert.deepEqual(errors, [])
})
