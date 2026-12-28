import { useParams, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { IncidentForm } from '../components/incidents/IncidentForm'
import { Heading, Result } from '../components/ui/Shared'
import { getIncident } from '../services/api'
import { useRequest } from '../hooks/useRequest'
import { pathFor } from '../utils/incidents'
function Edit({ id }) {
  const request = useRequest(getIncident, id)
  return <Result request={request}>{({ data }) => <IncidentForm key={id} item={data} />}</Result>
}
export default function Editor() {
  const { id } = useParams()
  return (
    <div className="editor">
      <Link className="back" to={id ? pathFor(id) : '/incidents'}>
        <ArrowLeft />
        {id ? 'Incident details' : 'All incidents'}
      </Link>
      <Heading
        title={id ? 'Edit incident' : 'Create incident'}
        sub={
          id
            ? 'Update the incident details or change its status.'
            : 'Record a new IT incident. Fields marked * are required.'
        }
      />
      {id ? <Edit id={id} /> : <IncidentForm />}
    </div>
  )
}
