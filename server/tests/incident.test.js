const test = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { once } = require('node:events')
const mongoose = require('mongoose')
const app = require('../server')
const connectDB = require('../config/db')
const Incident = require('../models/Incident')

const valid = {
  title: 'Connection timeout', description: 'Requests time out',
  category: 'Database', priority: 'High', reportedBy: 'Sam',
}

test('schema enforces required fields, limits and enums', async () => {
  for (const [field, value] of [
    ['title', ' '], ['title', 'a'.repeat(101)], ['description', ''],
    ['description', 'a'.repeat(2001)], ['reportedBy', ' '],
    ['category', 'Unknown'], ['priority', 'Urgent'], ['status', 'Closed'],
  ]) {
    const incident = new Incident({ ...valid, [field]: value })
    await assert.rejects(incident.validate(), error => Boolean(error.errors[field]), field)
  }
  await new Incident({ ...valid, title: 'a'.repeat(100),
    description: 'b'.repeat(2000) }).validate()
})

test('incident lifecycle through HTTP and local MongoDB', async t => {
  const db = 'incidentflow_test_' + randomUUID()
  await connectDB('mongodb://127.0.0.1:27017/' + db)
  const server = app.listen(0, '127.0.0.1')
  t.after(async () => {
    server.close()
    try {
      if (mongoose.connection.name === db) await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/api/incidents'
  async function request(method, path, body, expected) {
    const response = await fetch(path.startsWith('/api/') ? new URL(path, url) : url + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    const data = await response.json()
    assert.equal(response.status, expected, JSON.stringify(data))
    assert.equal(data.success, expected < 400)
    if (expected >= 400) assert.equal(typeof data.error, 'string')
    return data.pagination ? data : data.data
  }
  const health = await fetch(new URL('/api/health', url))
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), {
    success: true, message: 'IncidentFlow API is running',
  })
  const created = await request('POST', '', valid, 201)
  assert.equal(created.status, 'Open')
  assert.ok(created.createdAt && created.updatedAt)
  let version = created.__v
  const patch = async (body, status = 200) => {
    const record = await request('PATCH', '/' + created._id, { __v: version, ...body }, status)
    if (record) version = record.__v
    return record
  }
  await patch({ resolvedAt: '2020-01-01' }, 400)
  await patch({ status: 'In Progress', assignedTo: 'Alex' })
  await patch({ status: 'Resolved', resolutionNotes: ' ' }, 400)
  const resolved = await patch({ status: 'Resolved', resolutionNotes: 'Restarted service' })
  assert.ok(Date.parse(resolved.resolvedAt))
  assert.equal((await patch({ priority: 'Low' })).resolvedAt, resolved.resolvedAt)
  await patch({ resolutionNotes: '' }, 400)
  await patch({ status: 'Open' })
  const saved = await request('GET', '/' + created._id, undefined, 200)
  assert.equal(saved.status, 'Open')
  assert.equal(saved.resolvedAt, undefined)
  assert.equal(saved.assignedTo, 'Alex')

  const get = (path, status = 200) => request('GET', path, undefined, status)
  const id = '/' + created._id
  await t.test('invalid inputs and missing incidents', async () => {
    for (const body of [{}, { title: ' ' }, { priority: 'Urgent' }, { status: 'Closed' },
      { assignedTo: 7 }, { $set: { title: 'Override' } }, { createdAt: 'today' }]) {
      await patch(body, 400)
    }
    const malformed = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"private":',
    })
    assert.equal(malformed.status, 400)
    assert.deepEqual(await malformed.json(), { success: false, error: 'Invalid JSON' })
    await request('POST', '', { title: 'Incomplete' }, 400)
    await request('POST', '', { ...valid, status: 'Resolved' }, 400)
    for (const method of ['GET', 'PATCH', 'DELETE']) {
      await request(method, '/invalid', undefined, 400)
      await request(method, '/000000000000000000000000', undefined, 404)
    }
    for (const query of ['limit=0', 'limit=101', 'page=-1', 'page=1.2', 'sort=bad',
      'priority=Urgent', 'status=Done', 'category=bad', 'search=+', 'search=%00', 'limit=1&limit=2', 'x=1']) {
      await get('?' + query, 400)
    }
  })

  await t.test('PATCH requires a valid original version and rejects stale snapshots', async () => {
    await request('PATCH', id, { title: 'No version' }, 400)
    for (const __v of [-1, 1.5, '1', null]) await patch({ __v, title: 'Invalid' }, 400)
    const stale = await get(id)
    const current = await patch({ assignedTo: 'New owner' })
    assert.equal(current.__v, stale.__v + 1)
    await patch({ __v: stale.__v, assignedTo: 'Old owner' }, 409)
    assert.equal((await get(id)).assignedTo, 'New owner')
  })

  await t.test('only one simultaneous update with the same version succeeds', async () => {
    const write = assignedTo => fetch(url + id, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ __v: version, assignedTo }),
    })
    const responses = await Promise.all([write('One'), write('Two')])
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 409])
    const saved = await get(id)
    assert.equal(saved.__v, ++version)
    assert.equal(saved.assignedTo, (await responses.find(r => r.ok).json()).data.assignedTo)
  })

  await t.test('only supported transitions and explicit notes on each resolution', async () => {
    await patch({ status: 'In Progress' })
    await patch({ status: 'Open' })
    await patch({ status: 'Resolved' }, 400)
    const first = await patch({ status: 'Resolved', resolutionNotes: 'Repair one' })
    await patch({ status: 'In Progress' }, 400)
    const edited = await patch({ status: 'Resolved', assignedTo: 'Ops' })
    assert.equal(edited.resolvedAt, first.resolvedAt)
    const reopened = await patch({ status: 'Open' })
    assert.equal(reopened.resolvedAt, undefined)
    assert.equal(reopened.resolutionNotes, 'Repair one')
    await patch({ status: 'Resolved' }, 400)
    await patch({ status: 'Resolved', resolutionNotes: '  ' }, 400)
    const second = await patch({ status: 'Resolved', resolutionNotes: 'Repair two' })
    assert.equal(second.resolutionNotes, 'Repair two')
    assert.ok(Date.parse(second.resolvedAt) > Date.parse(first.resolvedAt))
    await patch({ status: 'Open' })
  })

  await t.test('create and partial update enforce exact text boundaries', async () => {
    for (const [key, max] of Object.entries({ reportedBy: 100, assignedTo: 100, resolutionNotes: 2000 })) {
      const value = 'a'.repeat(max)
      const record = await request('POST', '', { ...valid, [key]: value }, 201)
      await request('DELETE', '/' + record._id, undefined, 200)
      await request('POST', '', { ...valid, [key]: value + 'a' }, 400)
      await patch({ [key]: value })
      await patch({ [key]: value + 'a' }, 400)
      assert.equal((await get(id))[key], value)
    }
  })

  const ids = [created._id]
  for (let i = 1; i <= 5; i++) {
    const record = await request('POST', '', {
      ...valid, title: 'Host [' + i + ']', priority: 'Critical', category: 'Server',
      status: i === 1 ? 'Resolved' : i === 2 ? 'In Progress' : 'Open',
      ...(i === 1 && { resolutionNotes: 'Fixed' }),
    }, 201)
    ids.push(record._id)
    if (i === 1) assert.ok(record.resolvedAt)
  }

  await t.test('literal search, combined filters and pagination', async () => {
    const page = await get('?search=HOST&priority=Critical&category=Server&status=Open&sort=asc&page=2&limit=1')
    assert.deepEqual(page.pagination, { page: 2, limit: 1, total: 3, totalPages: 3 })
    assert.equal(page.data[0]._id, ids[4])
    assert.equal((await get('?search=REQUESTS')).pagination.total, 6)
    assert.equal((await get('?search=%5B1%5D')).pagination.total, 1)
    assert.equal((await get('?search=.*')).pagination.total, 0)
    assert.equal((await get('?status=In%20Progress')).data[0]._id, ids[2])
    const last = await get('?page=99&limit=5&sort=asc')
    assert.equal(last.pagination.page, 2)
    assert.deepEqual(last.data.map(r => r._id), [ids[5]])
    assert.equal((await get('')).data[0]._id, ids[5])
  })

  await t.test('dashboard counts and newest five', async () => {
    const { recentIncidents, ...counts } = await get('/api/stats')
    assert.deepEqual(recentIncidents.map(row => row._id), ids.slice(1).reverse())
    assert.deepEqual(counts, {
      total: 6, open: 4, inProgress: 1, resolved: 1, criticalUnresolved: 4,
      byPriority: { Critical: 5, Low: 1, Medium: 0, High: 0 },
      byCategory: { Server: 5, Database: 1, Network: 0, Application: 0, Deployment: 0, Other: 0 },
    })
  })

  await t.test('last-row deletion clamps pages and empty collections return page one', async () => {
    await request('DELETE', '/' + ids.pop(), undefined, 200)
    const last = await get('?page=2&limit=5')
    assert.deepEqual(last.pagination, { page: 1, limit: 5, total: 5, totalPages: 1 })
    assert.equal(last.data.length, 5)
    const empty = await get('?page=99&search=absent')
    assert.deepEqual(empty.pagination, { page: 1, limit: 10, total: 0, totalPages: 0 })
    assert.deepEqual(empty.data, [])
  })

  await t.test('deletion and empty dashboard', async () => {
    for (const _id of ids) {
      assert.deepEqual(await request('DELETE', '/' + _id, undefined, 200), { _id })
    }
    await get(id, 404)
    const empty = await get('/api/stats')
    assert.equal(empty.total, 0)
    assert.deepEqual(empty.recentIncidents, [])
    assert.equal((await get('?page=99')).pagination.page, 1)
  })

  await t.test('all dashboard facets exclude invalid statuses without changing records', async () => {
    await request('POST', '', { ...valid, priority: 'Critical' }, 201)
    const expected = await get('/api/stats')
    const base = { ...valid, priority: 'Critical', createdAt: new Date() }
    await Incident.collection.insertMany([base, ...['Unknown', null, ['Open']].map(status => ({
      ...base, _id: new mongoose.Types.ObjectId(), status,
    }))])
    const before = await Incident.collection.find().toArray()
    assert.equal(before.length, 5)
    assert.deepEqual(await get('/api/stats'), expected)
    assert.deepEqual(await Incident.collection.find().toArray(), before)
  })

  await t.test('unexpected errors produce a safe response and sanitized diagnostics', async t => {
    const log = t.mock.method(console, 'error', () => {})
    t.mock.method(Incident, 'aggregate', () => { throw new Error('private fault') })
    const response = await fetch(new URL('/api/stats?reporter=private', url))
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { success: false, error: 'Internal server error' })
    assert.equal(log.mock.callCount(), 1)
    const [entry] = log.mock.calls[0].arguments
    assert.equal(JSON.parse(entry).event, 'request_failed')
    assert.doesNotMatch(entry, /private|stack|reporter/i)
  })
})

