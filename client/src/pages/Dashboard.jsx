import { Link } from 'react-router-dom'
import {
  Layers,
  CircleDot,
  Clock3,
  CircleCheck,
  TriangleAlert,
  ArrowRight,
  Server,
  Database,
  Network,
  PanelsTopLeft,
  Rocket,
  Shapes,
  RefreshCw,
} from 'lucide-react'
import { stats } from '../services/api'
import { useRequest } from '../hooks/useRequest'
import { categories, priorities } from '../utils/incidents'
import { Card, Heading, NewButton, Result, Empty, Button } from '../components/ui/Shared'
import { IncidentTable } from '../components/incidents/Table'
const metrics = [
  ['Total incidents', 'total', Layers, 'blue'],
  ['Open', 'open', CircleDot, 'orange'],
  ['In progress', 'inProgress', Clock3, 'purple'],
  ['Resolved', 'resolved', CircleCheck, 'green'],
  ['Critical unresolved', 'criticalUnresolved', TriangleAlert, 'red'],
]
const colors = ['#ef4956', '#ff9147', '#f7bd35', '#3782fa']
const icons = [Server, Database, Network, PanelsTopLeft, Rocket, Shapes]
function Priority({ counts, total }) {
  const size = priorities.reduce((n, key) => n + counts[key], 0)

  const stops = priorities.map((key, i) => {
    const start = (priorities.slice(0, i).reduce((n, k) => n + counts[k], 0) / (size || 1)) * 100
    const end = start + (counts[key] / (size || 1)) * 100
    return colors[i] + ' ' + start + '% ' + end + '%'
  })
  return (
    <Card title="Incidents by priority">
      <div className="priority">
        <div
          className="donut"
          aria-hidden
          style={{ background: size ? 'conic-gradient(' + stops.join(',') + ')' : undefined }}
        >
          <div>
            <strong>{total}</strong>Total
          </div>
        </div>
        <div className="legend">
          {priorities.map((key, i) => (
            <Link key={key} to={'/incidents?priority=' + key}>
              <i style={{ background: colors[i] }} />
              {key}
              <strong>{counts[key]}</strong>
              <span>{size ? Math.round((counts[key] / size) * 100) : 0}%</span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  )
}
function Category({ counts }) {
  const max = Math.max(1, ...Object.values(counts))
  return (
    <Card title="Incidents by category">
      <div className="bars">
        {categories.map((key, i) => {
          const Icon = icons[i]
          return (
            <Link key={key} to={'/incidents?category=' + key}>
              <Icon size={16} />
              {key}
              <div>
                <div style={{ width: (counts[key] / max) * 100 + '%' }} />
              </div>
              <strong>{counts[key]}</strong>
            </Link>
          )
        })}
      </div>
    </Card>
  )
}
export default function Dashboard() {
  const request = useRequest(stats)
  return (
    <>
      <Heading title="Dashboard" sub="Overview of your IT incidents and their current status.">
        <div className="flex gap-2">
          <Button
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            disabled={!request.result && !request.error}
            onClick={request.retry}
          >
            <RefreshCw />
          </Button>
          <NewButton />
        </div>
      </Heading>
      <Result request={request}>
        {({ data }) => (
          <>
            <div className="metrics">
              {metrics.map(([name, key, Icon, color]) => (
                <Card key={key}>
                  <span className={color}>
                    <Icon size={21} />
                  </span>
                  <div>
                    {name}
                    <strong>{data[key]}</strong>
                  </div>
                </Card>
              ))}
            </div>
            <div className="charts">
              <Priority counts={data.byPriority} total={data.total} />
              <Category counts={data.byCategory} />
            </div>
            <Card
              title="Recent incidents"
              action={
                <Link className="link" to="/incidents">
                  View all <ArrowRight size={16} />
                </Link>
              }
            >
              {data.recentIncidents.length ? (
                <IncidentTable items={data.recentIncidents} />
              ) : (
                <Empty title="No incidents yet">
                  <p>New incidents will appear here as they’re reported.</p>
                  <Link className="link" to="/incidents/new">
                    Create your first incident <ArrowRight size={15} />
                  </Link>
                </Empty>
              )}
            </Card>
          </>
        )}
      </Result>
    </>
  )
}
