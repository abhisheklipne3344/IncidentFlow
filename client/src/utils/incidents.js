export const priorities = ['Critical', 'High', 'Medium', 'Low']
export const statuses = ['Open', 'In Progress', 'Resolved']
export const categories = ['Server', 'Database', 'Network', 'Application', 'Deployment', 'Other']
export const pathFor = (id) => '/incidents/' + encodeURIComponent(id)
export const date = (iso, time = false) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(time ? { hour: 'numeric', minute: '2-digit' } : {}),
  })
export const required = ['title', 'description', 'category', 'priority', 'reportedBy']
export function statusChange(item, values, key, value) {
  if (
    key === 'status' &&
    value !== values.status &&
    item.status !== 'Resolved' &&
    (value === 'Resolved' || values.status === 'Resolved')
  ) {
    // Keep prior notes for display only. A new resolution starts with an empty field.
    return {
      ...values,
      status: value,
      resolutionNotes: value === 'Resolved' ? '' : item.resolutionNotes || '',
    }
  }
  return { ...values, [key]: value }
}

export function validate(values) {
  const errors = {}
  for (const key of required) if (!values[key]?.trim()) errors[key] = 'This field is required.'
  if (values.status === 'Resolved' && !values.resolutionNotes?.trim())
    errors.resolutionNotes = 'Enter resolution notes to resolve this incident.'
  for (const [key, max] of Object.entries({
    title: 100,
    description: 2000,
    reportedBy: 100,
    assignedTo: 100,
    resolutionNotes: 2000,
  }))
    if (values[key]?.trim().length > max) errors[key] = 'Use at most ' + max + ' characters.'
  return errors
}
