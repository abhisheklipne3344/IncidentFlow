import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Field } from '../ui/Shared'
import {
  categories,
  priorities,
  statuses,
  statusChange,
  validate,
  pathFor,
  required,
} from '../../utils/incidents'
import { useMutation } from '../../hooks/useRequest'
import { create, update } from '../../services/api'

export function StatusFields({ bind, status, original, showNotes = false }) {
  const options = original === 'Resolved' ? ['Resolved', 'Open'] : statuses
  return (
    <>
      <Field label="Status" options={options} {...bind('status')} />
      {(status === 'Resolved' || showNotes) && (
        <Field
          label="Resolution notes"
          as="textarea"
          rows={3}
          placeholder="Describe how the incident was resolved"
          optional={status !== 'Resolved'}
          {...bind('resolutionNotes')}
        />
      )}
    </>
  )
}
export function IncidentForm({ item }) {
  const navigate = useNavigate()
  const keys = [...required, 'assignedTo', ...(item ? ['status', 'resolutionNotes'] : [])]
  const [values, set] = useState(() =>
    Object.fromEntries(
      keys.map((k) => [k, item?.[k] ?? ({ category: 'Other', priority: 'Medium' }[k] || '')]),
    ),
  )
  const [errors, flag] = useState({})
  const { busy, error, run } = useMutation()
  function bind(key) {
    return {
      name: key,
      value: values[key],
      error: errors[key],
      onChange: (e) => {
        set(statusChange(item, values, key, e.target.value))
        flag({ ...errors, [key]: null, ...(key === 'status' && { resolutionNotes: null }) })
      },
    }
  }
  function submit(e) {
    e.preventDefault()
    const issues = validate(values)
    flag(issues)
    if (Object.keys(issues).length) {
      e.currentTarget.elements[Object.keys(issues)[0]].focus()
      return
    }
    const body = Object.fromEntries(
      keys.map((k) => [k, values[k].trim()]).filter(([k, v]) => (item ? v !== (item[k] || '') : v)),
    )
    if (item && item.status !== 'Resolved' && values.status === 'Resolved') {
      body.resolutionNotes = values.resolutionNotes.trim()
    }
    if (!Object.keys(body).length) {
      navigate(pathFor(item._id))
      return
    }
    run(
      () => (item ? update(item, body) : create(body)),
      item ? 'Incident updated' : 'Incident created',
      (data) => navigate(pathFor(data._id), { replace: true }),
    )
  }
  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={busy}>
        <Card title="Incident information">
          <div className="fields">
            <Field label="Title" placeholder="Briefly summarize the issue" {...bind('title')} />
            <Field
              label="Description"
              as="textarea"
              rows={5}
              placeholder="Describe the issue, its impact and any steps already taken"
              {...bind('description')}
            />
            <div className="pair">
              <Field label="Category" options={categories} {...bind('category')} />
              <Field label="Priority" options={priorities} {...bind('priority')} />
            </div>
            <div className="pair">
              <Field label="Reported by" placeholder="Reporter’s name" {...bind('reportedBy')} />
              <Field
                label="Assigned to"
                placeholder="Unassigned"
                optional
                {...bind('assignedTo')}
              />
            </div>
            {item && (
              <StatusFields bind={bind} status={values.status} original={item.status} showNotes />
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </div>
          <div className="formfoot actions">
            <Button onClick={() => navigate(item ? pathFor(item._id) : '/incidents')}>
              Cancel
            </Button>
            <Button kind="primary" type="submit">
              {busy ? 'Saving…' : item ? 'Save changes' : 'Create incident'}
            </Button>
          </div>
        </Card>
      </fieldset>
    </form>
  )
}
