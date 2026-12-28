import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2, RefreshCw } from 'lucide-react'
import { Badge, DeleteDialog } from '../components/incidents/Table'
import { StatusFields } from '../components/incidents/IncidentForm'
import { Card, Button, Dialog, Result } from '../components/ui/Shared'
import { useRequest, useMutation } from '../hooks/useRequest'
import { date, pathFor, statusChange, validate } from '../utils/incidents'
import { getIncident, update } from '../services/api'

function StatusDialog({ item, close, done }) {
  const [values, set] = useState({
    status: item.status,
    resolutionNotes: item.resolutionNotes || '',
  })
  const { busy, error, run } = useMutation()
  const [issue, flag] = useState('')
  function bind(key) {
    return {
      value: values[key],
      error: key === 'resolutionNotes' ? issue : null,
      onChange: (e) => {
        set(statusChange(item, values, key, e.target.value))
        flag('')
      },
    }
  }
  function submit(e) {
    e.preventDefault()
    const warning = values.status === 'Resolved' && validate({ ...item, ...values }).resolutionNotes
    if (warning) {
      flag(warning)
      return
    }
    const body = { status: values.status }
    if (values.status === 'Resolved') body.resolutionNotes = values.resolutionNotes.trim()
    run(() => update(item, body), 'Status updated', done)
  }
  return (
    <Dialog title="Update status" close={close} busy={busy}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy} className="grid gap-5 mt-4">
          <StatusFields bind={bind} status={values.status} original={item.status} />
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" kind="primary">
              Save status
            </Button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  )
}
export default function Details() {
  const { id } = useParams(),
    navigate = useNavigate()
  const request = useRequest(getIncident, id)
  const [dialog, set] = useState('')
  const close = () => set('')
  return (
    <>
      <Link className="back" to="/incidents">
        <ArrowLeft />
        All incidents
      </Link>
      <Result request={request}>
        {({ data: item }) => (
          <>
            <div className="heading">
              <div>
                <div className="flex gap-2 mb-3">
                  <Badge value={item.status} />
                  <Badge value={item.priority} />
                </div>
                <h1>{item.title}</h1>
              </div>
              <div className="actions">
                <Button kind="red secondary" onClick={() => set('delete')}>
                  <Trash2 />
                  Delete
                </Button>
                <Button to={pathFor(id) + '/edit'}>
                  <Pencil />
                  Edit
                </Button>
                <Button kind="primary" onClick={() => set('status')}>
                  <RefreshCw />
                  Update status
                </Button>
              </div>
            </div>
            <div className="details">
              <div className="grid content-start gap-5">
                <Card title="Description">
                  <p>{item.description}</p>
                </Card>
                <Card title="Resolution notes">
                  <p>{item.resolutionNotes || 'No resolution notes recorded.'}</p>
                </Card>
              </div>
              <Card title="Incident details">
                <dl>
                  {[
                    ['Category', item.category],
                    ['Reported by', item.reportedBy],
                    ['Assigned to', item.assignedTo || 'Unassigned'],
                    ['Created', date(item.createdAt, true)],
                    ['Updated', date(item.updatedAt, true)],
                    ...(item.resolvedAt ? [['Resolved', date(item.resolvedAt, true)]] : []),
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </div>
            {dialog === 'delete' && (
              <DeleteDialog
                item={item}
                close={close}
                done={() => navigate('/incidents', { replace: true })}
              />
            )}
            {dialog === 'status' && (
              <StatusDialog
                item={item}
                close={close}
                done={() => {
                  close()
                  request.retry()
                }}
              />
            )}
          </>
        )}
      </Result>
    </>
  )
}
