import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { Card, Result, Empty, Heading, Button, NewButton } from '../components/ui/Shared'
import { IncidentTable, DeleteDialog } from '../components/incidents/Table'
import { list } from '../services/api'
import { useRequest } from '../hooks/useRequest'
import { categories, priorities, statuses } from '../utils/incidents'

function withSearch(params, text) {
  const next = new URLSearchParams(params)
  next.delete('page')
  if (text) next.set('search', text)
  else next.delete('search')
  return next
}
export default function Incidents() {
  const [params, setParams] = useSearchParams()
  const [item, select] = useState()
  const search = params.get('search') || ''
  const [input, setInput] = useState(null)
  const draft = input?.params === params ? input.value : search
  function type(value) {
    setInput({ params, value })
  }
  const request = useRequest(list, params.toString())
  function change(key, value) {
    const next = withSearch(params, draft.trim())
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  useEffect(() => {
    if (draft.trim() === search) return
    const id = setTimeout(() => setParams(withSearch(params, draft.trim()), { replace: true }), 320)
    return () => clearTimeout(id)
  }, [draft, params, search, setParams])
  const effectivePage = request.result?.pagination.page
  useEffect(() => {
    if (!effectivePage || effectivePage === Number(params.get('page') || 1)) return
    const next = new URLSearchParams(params)
    if (effectivePage === 1) next.delete('page')
    else next.set('page', effectivePage)
    setParams(next, { replace: true })
  }, [effectivePage, params, setParams])
  function clear() {
    type('')
    setParams({})
  }
  function deleted() {
    select(null)
    request.retry()
  }
  return (
    <>
      <Heading title="All incidents" sub="Search, filter and manage reported incidents.">
        <NewButton />
      </Heading>
      <Card>
        <div className="filters">
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label="Search title and description"
              placeholder="Search title or description"
              maxLength={2000}
              value={draft}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          {[
            ['priority', 'All priorities', priorities],
            ['category', 'All categories', categories],
            ['status', 'All statuses', statuses],
          ].map(([key, label, options]) => (
            <select
              key={key}
              aria-label={key}
              value={params.get(key) || ''}
              onChange={(e) => change(key, e.target.value)}
            >
              <option value="">{label}</option>
              {options.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ))}
          <select
            aria-label="Sort by creation date"
            value={params.get('sort') || 'desc'}
            onChange={(e) => change('sort', e.target.value)}
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
          <Button kind="plain" onClick={clear}>
            <RotateCcw />
            Clear filters
          </Button>
        </div>
        <Result request={request}>
          {({ data, pagination: { page, limit, total, totalPages } }) => (
            <>
              {data.length ? (
                <IncidentTable items={data} onDelete={select} />
              ) : (
                <Empty title={params.size ? 'No matching incidents' : 'No incidents yet'}>
                  {params.size ? <Button onClick={clear}>Clear filters</Button> : <NewButton />}
                </Empty>
              )}
              {total > 0 && (
                <div className="pagination">
                  <span>
                    {data.length
                      ? (page - 1) * limit +
                        1 +
                        '–' +
                        Math.min(page * limit, total) +
                        ' of ' +
                        total +
                        ' incidents'
                      : total + ' incidents'}
                  </span>
                  <select
                    aria-label="Rows per page"
                    value={limit}
                    onChange={(e) => change('limit', e.target.value)}
                  >
                    {[...new Set([10, 20, 50, limit])].map((n) => (
                      <option key={n} value={n}>
                        {n} per page
                      </option>
                    ))}
                  </select>
                  <Button
                    aria-label="Previous page"
                    disabled={page <= 1}
                    onClick={() => change('page', Math.min(page - 1, totalPages))}
                  >
                    <ChevronLeft />
                  </Button>
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    aria-label="Next page"
                    disabled={page >= totalPages}
                    onClick={() => change('page', page + 1)}
                  >
                    <ChevronRight />
                  </Button>
                </div>
              )}
            </>
          )}
        </Result>
      </Card>
      {item && <DeleteDialog item={item} close={() => select(null)} done={deleted} />}
    </>
  )
}
