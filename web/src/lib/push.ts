'use client'

import { api } from '@/lib/api'

// Notifications that show even when the app is closed. The server side is Backend/utils/push.js

export type PushState = 'unsupported' | 'ask' | 'on' | 'blocked'

export function pushState(): PushState {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return Notification.permission === 'granted' ? 'on' : Notification.permission === 'denied' ? 'blocked' : 'ask'
}

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

// Tells the server which phone this is. True when notifications are really working. It links the phone to whoever is signed in, or to no one.
export async function syncPush() {
  if (pushState() !== 'on') return false
  const worker = await navigator.serviceWorker.getRegistration()
  if (!worker) return false // "npm run dev" has no service worker
  const ready = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error('That took too long. Close the app, open it and try again.')), 10000))])
  const sub = await ready.pushManager.getSubscription()
    ?? await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes((await api<{ key: string }>('/push/key')).key) })
  const { endpoint, keys } = sub.toJSON()
  await api('/push', 'POST', { endpoint, keys })
  return true
}

// Must be called straight from a tap, or iPhones refuse to show the question
export async function turnOnPush(): Promise<PushState> {
  await Notification.requestPermission()
  const working = await syncPush()
  const state = pushState()
  if (state === 'on' && !working) throw new Error('Notifications could not start on this phone. Close the app, open it and try again.')
  return state
}
