import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import Incidents from './pages/Incidents'
import Details from './pages/Details'
import Editor from './pages/Editor'
import { Button, Empty, Card } from './components/ui/Shared'
import './App.css'
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="incidents" element={<Incidents />} />
          <Route path="incidents/new" element={<Editor />} />
          <Route path="incidents/:id" element={<Details />} />
          <Route path="incidents/:id/edit" element={<Editor />} />
          <Route
            path="*"
            element={
              <Card>
                <Empty title="Page not found">
                  <Button to="/">Back to dashboard</Button>
                </Empty>
              </Card>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
