const Incident = require('../models/Incident')

function groupBy(field) {
  return [{ $group: { _id: '$' + field, count: { $sum: 1 } } }]
}

function counts(field, rows) {
  const values = Incident.schema.path(field).enumValues
  const totals = new Map(rows.map(row => [row._id, row.count]))
  return Object.fromEntries(values.map(value => [value, totals.get(value) || 0]))
}

exports.stats = async (req, res) => {
  const [result] = await Incident.aggregate([
    // A scalar enum match keeps missing, unknown and array statuses out of every facet.
    { $match: { $expr: { $in: ['$status', Incident.schema.path('status').enumValues] } } },
    { $facet: {
      statuses: groupBy('status'),
      priorities: groupBy('priority'),
      categories: groupBy('category'),
      critical: [
        { $match: { priority: 'Critical', status: { $in: ['Open', 'In Progress'] } } },
        { $count: 'count' },
      ],
      recentIncidents: [{ $sort: { createdAt: -1, _id: -1 } }, { $limit: 5 }],
    } },
  ])
  const statuses = counts('status', result.statuses)
  res.json({ success: true, data: {
    total: result.statuses.reduce((sum, row) => sum + row.count, 0),
    open: statuses.Open,
    inProgress: statuses['In Progress'],
    resolved: statuses.Resolved,
    criticalUnresolved: result.critical[0]?.count ?? 0,
    byPriority: counts('priority', result.priorities),
    byCategory: counts('category', result.categories),
    recentIncidents: result.recentIncidents,
  } })
}
