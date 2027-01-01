// Stands in for lib/api: same functions, but the answers come from server.js in this page
import { useCallback, useEffect, useState } from 'react'
import { handle } from './server.js'

export const API = '/api'
export class ApiError extends Error { constructor(message, status) { super(message); this.status = status } }

export async function api(path, method = 'GET', body) {
  await new Promise((r) => setTimeout(r, method === 'GET' ? 60 : 350))
  try {
    const answer = handle(method, path, body instanceof FormData ? Object.fromEntries(body) : JSON.parse(JSON.stringify(body ?? {})))
    return JSON.parse(JSON.stringify(answer ?? {}))
  } catch (e) {
    if (!e.status) console.error(e)
    throw new ApiError(e.message, e.status || 500)
  }
}
export const messageOf = (e) => (e instanceof Error ? e.message : 'Something went wrong.')

export function useLoad(path) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const reload = useCallback(async () => { try { setData(await api(path)); setError('') } catch (e) { setError(messageOf(e)) } }, [path])
  useEffect(() => { void reload() }, [reload])
  return { data, error, reload }
}
