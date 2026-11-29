import { useEffect, useState } from 'react'
import { getJson } from './api'

export function useApiData(path) {
  const [state, setState] = useState({})
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    getJson(path, controller.signal)
      .then((data) => setState({ path, attempt, data }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ path, attempt, error: error.message })
      })
    return () => controller.abort()
  }, [path, attempt])
  const result = state.path === path && state.attempt === attempt ? state : {}
  return { ...result, retry: () => setAttempt((value) => value + 1) }
}
