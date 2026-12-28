const path = require('node:path')
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true })
const express = require('express')
const cors = require('cors')
const connectDB = require('./config/db')
const { readConfig, listen } = require('./config/startup')

function createApp(origin) {
  const app = express()
  app.use(cors({ origin }))
  app.use(express.json())
  app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'IncidentFlow API is running' })
  })
  app.use('/api/incidents', require('./routes/incidentRoutes'))
  app.use('/api/stats', require('./routes/statsRoutes'))
  app.use((req, res) => res.status(404).json({ success: false, error: 'Route not found' }))
  app.use(require('./middleware/errorMiddleware'))
  return app
}

async function start() {
  const { port, origin } = readConfig(process.env)
  const app = createApp(origin)
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.')
  try {
    await connectDB(process.env.MONGODB_URI)
  } catch {
    throw new Error('MongoDB connection failed. Check database availability and configuration.')
  }
  try {
    await listen(app, port)
  } catch (error) {
    if (error.code === 'EADDRINUSE') throw new Error('Port ' + port + ' is already in use.')
    throw new Error('Could not listen on loopback port ' + port + '. Check local permissions.')
  }
  console.log('IncidentFlow listening on port', port)
}

if (require.main === module) {
  start().catch(error => {
    console.error('Startup failed.', error.message)
    process.exit(1)
  })
} else {
  module.exports = createApp(readConfig(process.env).origin)
}
