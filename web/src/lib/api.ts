'use client'

import { useCallback, useEffect, useState } from 'react'

// /api is passed on to the Express server: by public/api/index.php online, and by next.config.ts in "npm run dev"
export const API = '/api'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  let res: Response
  try {
    res = await fetch(API + path, {
      method,
      credentials: 'include',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('Could not reach Zeus. Check your internet and try again.', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.message || 'Something went wrong. Please try again.', res.status)
  return data as T
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

// Loads a path, and loads it again when the person comes back to the tab
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    try { setData(await api<T>(path)); setError('') } catch (e) { setError(messageOf(e)) }
  }, [path])
  useEffect(() => {
    void reload()
    const back = () => { if (document.visibilityState === 'visible') void reload() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [reload])
  return { data, error, reload }
}
