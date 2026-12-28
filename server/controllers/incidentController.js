const Incident = require('../models/Incident')
const HttpError = require('../middleware/HttpError')

const fields = new Set([
  'title', 'description', 'category', 'priority', 'status',
  'reportedBy', 'assignedTo', 'resolutionNotes',
])
const transitions = new Map([
  ['Open', ['In Progress', 'Resolved']],
  ['In Progress', ['Open', 'Resolved']],
  ['Resolved', ['Open']],
])
const filters = ['priority', 'category', 'status']
const parameters = new Set([...filters, 'search', 'sort', 'page', 'limit'])

function input(body) {
  if (!body || typeof body !== 'object' || !Object.keys(body).length ||
      Object.entries(body).some(([key, value]) => !fields.has(key) || typeof value !== 'string')) {
    throw new HttpError(400, 'Provide editable incident fields with string values.')
  }
  return body
}

function listOptions(query) {
  for (const [key, value] of Object.entries(query)) {
    if (!parameters.has(key) || typeof value !== 'string') {
      throw new HttpError(400, 'Unknown or repeated query parameter')
    }
  }
  const { page = '1', limit = '10', sort = 'desc', search } = query
  if (![page, limit].every(value => /^[1-9]\d*$/.test(value)) ||
      Number(limit) > 100 || !Number.isSafeInteger(Number(page) * Number(limit))) {
    throw new HttpError(400, 'Use positive integers for page and limit (maximum limit 100)')
  }
  if (!['asc', 'desc'].includes(sort)) throw new HttpError(400, 'Sort must be asc or desc')
  const match = {}
  for (const field of filters) {
    if (query[field] === undefined) continue
    if (!Incident.schema.path(field).enumValues.includes(query[field])) {
      throw new HttpError(400, 'Invalid ' + field)
    }
    match[field] = query[field]
  }
  if (search !== undefined) {
    if (!search.trim() || search.includes('\0') || search.length > 2000) throw new HttpError(400, 'Invalid search text')
    const pattern = new RegExp(search.trim().replace(/[.*+?^$()|[\]\\{}]/g, '\\$&'), 'i')
    match.$or = [{ title: pattern }, { description: pattern }]
  }
  return { match, page: Number(page), limit: Number(limit), direction: sort === 'asc' ? 1 : -1 }
}

exports.list = async (req, res) => {
  const { match, page: requested, limit, direction } = listOptions(req.query)
  const total = await Incident.countDocuments(match)
  const totalPages = Math.ceil(total / limit)
  const page = Math.min(requested, totalPages || 1)
  const data = total ? await Incident.find(match).sort({ createdAt: direction, _id: direction })
    .skip((page - 1) * limit).limit(limit) : []
  res.json({ success: true, data, pagination: { page, limit, total, totalPages } })
}

exports.create = async (req, res) => {
  const data = await Incident.create(input(req.body))
  res.status(201).json({ success: true, data })
}

async function findIncident(id, remove = false) {
  const incident = remove ? await Incident.findByIdAndDelete(id) : await Incident.findById(id)
  if (!incident) throw new HttpError(404, 'Incident not found')
  return incident
}

exports.getOne = async (req, res) => {
  res.json({ success: true, data: await findIncident(req.params.id) })
}

exports.update = async (req, res) => {
  const incident = await findIncident(req.params.id)
  const { __v, ...changes } = req.body ?? {}
  if (!Number.isSafeInteger(__v) || __v < 0) {
    throw new HttpError(400, 'Include the current incident version (__v).')
  }
  // Compare the original client snapshot. Optimistic save also guards the read/write gap.
  if (__v !== incident.__v) throw new HttpError(409, 'Incident changed. Reload the latest incident and try again.')
  input(changes)
  const next = changes.status
  if (next !== undefined && next !== incident.status) {
    if (!transitions.get(incident.status)?.includes(next)) {
      throw new HttpError(400, 'Unsupported incident status transition.')
    }
    if (next === 'Resolved' && !changes.resolutionNotes?.trim()) {
      throw new HttpError(400, 'Provide new resolution notes for this resolution.')
    }
  }
  incident.set(changes)
  res.json({ success: true, data: await incident.save() })
}

exports.remove = async (req, res) => {
  const incident = await findIncident(req.params.id, true)
  res.json({ success: true, data: { _id: incident._id } })
}

