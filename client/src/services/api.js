import axios from 'axios'
import { pathFor } from '../utils/incidents'
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
})
api.interceptors.response.use(({ data }) => {
  if (data?.success !== true) throw new Error('Unexpected API response. Check the API URL.')
  return data
})
export const health = (signal) => api.get('/health', { signal })
export const stats = (signal) => api.get('/stats', { signal })
export const list = (signal, query) =>
  api.get('/incidents', { signal, params: new URLSearchParams(query) })
export const getIncident = (signal, id) => api.get(pathFor(id), { signal })
export const create = (body) => api.post('/incidents', body)
export const update = (item, body) => api.patch(pathFor(item._id), { ...body, __v: item.__v })
export const remove = (id) => api.delete(pathFor(id))
export function message(error) {
  if (!axios.isAxiosError(error)) return error.message
  if (!error.response) return 'Unable to reach the API. Check your connection and try again.'
  if (error.response.status === 409)
    return 'This incident changed. Reload the latest incident information before saving again.'
  if (error.response.status >= 500)
    return 'The server could not complete the request. Please try again.'
  return error.response.data?.error || 'Request failed. Please try again.'
}
