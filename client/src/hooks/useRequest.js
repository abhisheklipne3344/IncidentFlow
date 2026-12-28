import { useState, useEffect, useRef, useContext, createContext } from 'react'
import { message } from '../services/api'
export const ToastContext = createContext()
export function useRequest(load, key = '', interval = 0) {
  const [attempt, setAttempt] = useState(0)
  const [state, set] = useState({})
  const retry = () => setAttempt((n) => n + 1)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    load(signal, key)
      .then((result) => {
        if (!signal.aborted) set({ key, attempt, result })
      })
      .catch((error) => {
        if (!signal.aborted) set({ key, attempt, error: message(error) })
      })
    const timer = interval ? setTimeout(retry, interval) : null
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [load, key, attempt, interval])
  return { retry, ...(state.key === key && state.attempt === attempt ? state : {}) }
}
export function useMutation() {
  const toast = useContext(ToastContext)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const lock = useRef(false)
  const [busy, set] = useState(false)
  const [error, setError] = useState('')
  async function run(action, success, done) {
    if (lock.current) return
    lock.current = true
    set(true)
    setError('')
    try {
      const response = await action()
      toast(success)
      if (active.current) done(response.data)
    } catch (err) {
      const text = message(err)
      setError(text)
      toast(text, true)
    } finally {
      lock.current = false
      set(false)
    }
  }
  return { run, busy, error }
}
