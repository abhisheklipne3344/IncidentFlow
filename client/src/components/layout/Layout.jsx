import { useEffect, useState, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Layers,
  SquarePlus,
  Menu,
  X,
  CalendarDays,
  Search,
  CircleCheck,
  CircleAlert,
  PanelLeft,
} from 'lucide-react'
import { health } from '../../services/api'
import { ToastContext, useRequest } from '../../hooks/useRequest'
import { Button } from '../ui/Shared'

function Sidebar({ close, connection: { result, error } }) {
  const { pathname } = useLocation()
  return (
    <div className="sidebar">
      <div className="brand">
        <Link to="/">
          <img width="35" height="35" alt="" src="/flow.svg" />
          IncidentFlow
        </Link>
        {close && (
          <button aria-label="Close navigation" onClick={close}>
            <X />
          </button>
        )}
      </div>
      <nav>
        <small>Workspace</small>
        {[
          [LayoutDashboard, 'Dashboard', '/'],
          [Layers, 'All incidents', '/incidents'],
          [SquarePlus, 'Create incident', '/incidents/new'],
        ].map(([Icon, name, path]) => (
          <NavLink
            key={path}
            to={path}
            end={path !== '/incidents' || pathname === '/incidents/new'}
          >
            <Icon size={19} />
            {name}
          </NavLink>
        ))}
      </nav>
      <div className="connection">
        <i className={error ? 'offline' : result ? 'online' : ''} />
        {error ? 'API unavailable' : result ? 'API connected' : 'Checking API…'}
      </div>
    </div>
  )
}
export default function Layout() {
  const connection = useRequest(health, '', 60000)
  const [collapsed, toggle] = useState(false)
  const [toast, set] = useState(null)
  const drawer = useRef()
  const [today] = useState(() => new Date())
  const location = useLocation(),
    navigate = useNavigate()
  useEffect(() => {
    drawer.current.close()
    window.scrollTo(0, 0)
  }, [location.pathname])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => set(null), 4200)
      return () => clearTimeout(id)
    }
  }, [toast])
  function search(e) {
    e.preventDefault()
    const text = e.currentTarget.elements.query.value.trim()
    navigate('/incidents' + (text ? '?' + new URLSearchParams({ search: text }) : ''))
    e.currentTarget.reset()
  }
  return (
    <ToastContext.Provider value={(text, error) => set({ text, error })}>
      <div className={collapsed ? 'shell collapsed' : 'shell'}>
        <aside>
          <Sidebar connection={connection} />
        </aside>
        <dialog
          ref={drawer}
          className="drawer"
          aria-label="Navigation"
          onClick={(e) => {
            if (e.target === drawer.current || e.target.closest('a')) drawer.current.close()
          }}
        >
          <Sidebar connection={connection} close={() => drawer.current.close()} />
        </dialog>
        <div className="min-w-0">
          <header>
            <Button
              kind="icon mobile"
              aria-label="Open navigation"
              onClick={() => drawer.current.showModal()}
            >
              <Menu />
            </Button>
            <Button
              kind="icon desktop"
              aria-label="Toggle sidebar"
              onClick={() => toggle(!collapsed)}
            >
              <PanelLeft />
            </Button>
            <form className="global" role="search" onSubmit={search}>
              <Search />
              <input
                aria-label="Search all incidents"
                type="search"
                name="query"
                maxLength={2000}
                placeholder="Search incidents…"
              />
            </form>
            <div className="today">
              <CalendarDays />
              {today.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </div>
          </header>
          <main>
            <Outlet />
          </main>
        </div>
      </div>
      {toast && (
        <div className={'toast ' + (toast.error ? 'failed' : '')} role="alert">
          {toast.error ? <CircleAlert /> : <CircleCheck />}
          {toast.text}
          <button aria-label="Dismiss" onClick={() => set(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  )
}
