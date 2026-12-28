const test = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const mongoose = require('mongoose')
const { readConfig, listen } = require('../config/startup')
const app = require('../server')

test('startup accepts only valid ports and HTTP origins', () => {
  assert.deepEqual(readConfig({}), { port: 5000, origin: 'http://localhost:5173' })
  assert.deepEqual(readConfig({ PORT: '65535', CLIENT_ORIGIN: 'https://example.org/' }),
    { port: 65535, origin: 'https://example.org' })
  for (const PORT of ['0', '65536', '-1', '1.2', '', 'abc', ' 80', '1e3']) {
    assert.throws(() => readConfig({ PORT }), /PORT/)
  }
  for (const CLIENT_ORIGIN of ['', 'invalid', '*', 'https://*', 'http://localhost:', 'https://*.example.org', 'ftp://example.org',
    'http://localhost:0', 'http://localhost/path', 'https://user@example.org', 'http://localhost?q=1']) {
    assert.throws(() => readConfig({ CLIENT_ORIGIN }), /CLIENT_ORIGIN/)
  }
})

test('configuration and database failures exit safely without logging raw values', async () => {
  for (const [options, expected] of [
    [{ PORT: 'private-invalid' }, /PORT must be/],
    [{ CLIENT_ORIGIN: 'private-invalid' }, /CLIENT_ORIGIN must be/],
    [{ MONGODB_URI: '' }, /MONGODB_URI is required/],
    [{ MONGODB_URI: 'private-invalid' }, /MongoDB connection failed/],
  ]) {
    await assert.rejects(promisify(execFile)(process.execPath, [require.resolve('../server')], {
      env: { ...process.env, MONGODB_URI: 'private-invalid', ...options },
      timeout: 15000, windowsHide: true,
    }), error => {
      assert.equal(error.code, 1)
      assert.match(error.stderr, expected)
      assert.doesNotMatch(error.stderr, /private-invalid|    at /)
      return true
    })
  }
})

test('listener is loopback only and occupied ports fail cleanly', async t => {
  const listener = await listen(app, 0)
  const { port, address } = listener.address()
  const db = 'incidentflow_start_' + randomUUID().replaceAll('-', '')
  const uri = 'mongodb://127.0.0.1:27017/' + db
  t.after(async () => {
    listener.close()
    try {
      if (mongoose.connection.name === db) await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })
  assert.equal(address, '127.0.0.1')
  await mongoose.connect(uri)
  await assert.rejects(promisify(execFile)(process.execPath, [require.resolve('../server')], {
    env: { ...process.env, PORT: String(port), MONGODB_URI: uri },
    timeout: 15000, windowsHide: true,
  }), error => {
    assert.equal(error.code, 1)
    assert.equal(error.stderr.trim(), 'Startup failed. Port ' + port + ' is already in use.')
    return true
  })
})
