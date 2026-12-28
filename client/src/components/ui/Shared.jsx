import { useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Inbox, TriangleAlert, X, ArrowLeft } from 'lucide-react'
export function Button({ to, kind = 'secondary', className = '', ...props }) {
  const Tag = to ? Link : 'button'
  return (
    <Tag
      {...(to ? { to } : { type: 'button' })}
      className={'btn ' + kind + ' ' + className}
      {...props}
    />
  )
}
export function NewButton() {
  return (
    <Button kind="primary" to="/incidents/new">
      <Plus />
      New incident
    </Button>
  )
}
export function Heading({ title, sub, children }) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  )
}
export function Card({ title, action, children, className = '' }) {
  return (
    <section className={'card ' + className}>
      {title && (
        <div className="cardhead">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function Empty({ title, children, error = false }) {
  const Icon = error ? TriangleAlert : Inbox
  return (
    <div className="empty" role={error ? 'alert' : 'status'}>
      <span>
        <Icon size={24} />
      </span>
      <h3>{title}</h3>
      {children}
    </div>
  )
}
export function Result({ request, children }) {
  if (request.error)
    return (
      <Card>
        <Empty title={request.error} error>
          <div className="flex flex-wrap gap-2 justify-center">
            <Button to="/incidents">
              <ArrowLeft />
              All incidents
            </Button>
            <Button onClick={request.retry}>Try again</Button>
          </div>
        </Empty>
      </Card>
    )
  if (!request.result)
    return (
      <div role="status" aria-label="Loading" className="skeleton motion-safe:animate-pulse">
        <div />
        <div />
        <div />
      </div>
    )
  return children(request.result)
}
export function Field({ label, options, error, as: Tag = 'input', optional = false, ...props }) {
  return (
    <label className="field">
      <span>
        {label}
        {optional ? <small> (optional)</small> : <b> *</b>}
      </span>
      {options ? (
        <select required={!optional} aria-invalid={!!error} {...props}>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : (
        <Tag required={!optional} aria-invalid={!!error} {...props} />
      )}
      {error && (
        <span role="alert" className="error">
          {error}
        </span>
      )}
    </label>
  )
}
export function Dialog({ title, close, busy, children }) {
  const ref = useRef()
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="dialog-title">{title}</h2>
        <Button kind="icon" disabled={busy} onClick={close} aria-label="Close">
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  )
}
