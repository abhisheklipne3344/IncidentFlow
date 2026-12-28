const HttpError = require('./HttpError')

module.exports = function errorMiddleware(err, req, res, next) {
  if (res.headersSent) return next(err)
  const fail = (status, error) => res.status(status).json({ success: false, error })
  if (err instanceof HttpError) return fail(err.status, err.message)
  if (err.name === 'ValidationError') {
    return fail(400, 'Invalid or missing fields: ' + Object.keys(err.errors).join(', '))
  }
  if (err.name === 'VersionError') return fail(409, 'Incident changed. Reload and try again.')
  if (err.name === 'DocumentNotFoundError') return fail(404, 'Incident not found')
  if (err.type === 'entity.parse.failed') return fail(400, 'Invalid JSON')
  if (err.status >= 400 && err.status < 500) return fail(err.status, 'Invalid request')
  // Use the static route template, never the URL, request body or exception text.
  console.error(JSON.stringify({
    event: 'request_failed',
    method: req.method,
    route: req.route ? req.baseUrl + req.route.path : 'unmatched',
    component: err.name === 'MongoServerError' ? 'database' : 'application',
    status: 500,
  }))
  return fail(500, 'Internal server error')
}
