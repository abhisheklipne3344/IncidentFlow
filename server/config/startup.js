function readConfig(env) {
  const { PORT = '5000', CLIENT_ORIGIN = 'http://localhost:5173' } = env
  if (!/^[1-9]\d{0,4}$/.test(PORT) || Number(PORT) > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.')
  }
  const origin = URL.canParse(CLIENT_ORIGIN) ? new URL(CLIENT_ORIGIN) : null
  if (!origin || !/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(CLIENT_ORIGIN) ||
      /:\/?$/.test(CLIENT_ORIGIN) || origin.port === '0' || origin.hostname.includes('*')) {
    throw new Error('CLIENT_ORIGIN must be an HTTP or HTTPS origin without credentials, path, query or fragment.')
  }
  return { port: Number(PORT), origin: origin.origin }
}

function listen(app, port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1')
    server.once('error', reject)
    server.once('listening', () => {
      server.off('error', reject)
      server.on('error', () => console.error('IncidentFlow listener error.'))
      resolve(server)
    })
  })
}

module.exports = { readConfig, listen }
