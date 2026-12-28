import { Link } from 'react-router-dom'
import {
  Eye,
  Pencil,
  Trash2,
  ChevronsUp,
  ChevronUp,
  Equal,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { Button, Dialog } from '../ui/Shared'
import { useMutation } from '../../hooks/useRequest'
import { date, pathFor } from '../../utils/incidents'
import { remove } from '../../services/api'
export function Badge({ value }) {
  const Icon = { Critical: ChevronsUp, High: ChevronUp, Medium: Equal, Low: ChevronDown }[value]
  return (
    <span className={'badge ' + value?.replaceAll(' ', '')}>
      {Icon ? <Icon size={14} /> : <i />}
      {value}
    </span>
  )
}
export function DeleteDialog({ item, close, done }) {
  const { busy, error, run } = useMutation()
  return (
    <Dialog title="Delete incident?" busy={busy} close={close}>
      <p className="my-5">This permanently deletes “{item.title}”. This action cannot be undone.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <Button disabled={busy} onClick={close}>
          Cancel
        </Button>
        <Button
          disabled={busy}
          kind="danger"
          onClick={() => run(() => remove(item._id), 'Incident deleted', done)}
        >
          {busy ? 'Deleting…' : 'Delete incident'}
        </Button>
      </div>
    </Dialog>
  )
}
export function IncidentTable({ items, onDelete }) {
  return (
    <table className={onDelete ? 'full' : ''}>
      <thead>
        <tr>
          <th>Incident title</th>
          <th>Category</th>
          <th>Priority</th>
          <th>Status</th>
          {onDelete && (
            <>
              <th>Reporter</th>
              <th>Assignee</th>
            </>
          )}
          <th>Created</th>
          <th>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => {
          const path = pathFor(item._id)
          return (
            <tr key={path}>
              <td>
                <Link className="titlelink" to={path}>
                  {item.title}
                </Link>
              </td>
              <td data-label="Category">{item.category}</td>
              <td data-label="Priority">
                <Badge value={item.priority} />
              </td>
              <td data-label="Status">
                <Badge value={item.status} />
              </td>
              {onDelete && (
                <>
                  <td data-label="Reporter">{item.reportedBy}</td>
                  <td data-label="Assignee">{item.assignedTo || 'Unassigned'}</td>
                </>
              )}
              <td data-label="Created">{date(item.createdAt)}</td>
              <td>
                <div className="flex justify-end">
                  <Button kind="icon" to={path} aria-label={'View ' + item.title}>
                    {onDelete ? <Eye /> : <ChevronRight />}
                  </Button>
                  {onDelete && (
                    <>
                      <Button kind="icon" to={path + '/edit'} aria-label={'Edit ' + item.title}>
                        <Pencil />
                      </Button>
                      <Button
                        kind="icon red"
                        aria-label={'Delete ' + item.title}
                        onClick={() => onDelete(item)}
                      >
                        <Trash2 />
                      </Button>
                    </>
                  )}
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
