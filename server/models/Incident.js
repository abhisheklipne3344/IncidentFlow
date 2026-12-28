const mongoose = require('mongoose')

const incidentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  category: {
    type: String, required: true,
    enum: ['Server', 'Database', 'Network', 'Application', 'Deployment', 'Other'],
  },
  priority: { type: String, required: true, enum: ['Low', 'Medium', 'High', 'Critical'] },
  status: {
    type: String, required: true, default: 'Open',
    enum: ['Open', 'In Progress', 'Resolved'],
  },
  reportedBy: { type: String, required: true, trim: true, maxlength: 100 },
  assignedTo: { type: String, trim: true, maxlength: 100 },
  resolutionNotes: {
    type: String, trim: true, maxlength: 2000,
    required() { return this.status === 'Resolved' },
  },
  resolvedAt: Date,
}, { collection: 'incidents', timestamps: true, optimisticConcurrency: true })

// Use document saves for status changes so validation sees the complete incident.
incidentSchema.pre('save', function () {
  if (this.status !== 'Resolved') this.resolvedAt = undefined
  else if (this.isNew || this.isModified('status')) this.resolvedAt = new Date()
})

module.exports = mongoose.model('Incident', incidentSchema)
