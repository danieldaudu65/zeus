'use client'

import { useEffect, useState } from 'react'
import { messageOf } from '@/lib/api'
import { inBrowser, isStandalone, platform } from '@/lib/install'
import { pushState, turnOnPush } from '@/lib/push'
import type { PushState } from '@/lib/push'
import { Button, Notice } from './ui'

const LATER = 'zeus-push-later'
const THREE_DAYS = 3 * 24 * 60 * 60 * 1000
const saidLater = () => { try { return Date.now() - Number(localStorage.getItem(LATER) || 0) < THREE_DAYS } catch { return false } }

function useTurnOn(done: (s: PushState) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function turnOn() {
    setBusy(true); setError('')
    try { done(await turnOnPush()) } catch (e) { setError(messageOf(e)) }
    setBusy(false)
  }
  return { busy, error, turnOn }
}

// Our own question comes first. The phone's question can only be shown once, so it is
// kept for people who say yes here. "Not now" asks again after 3 days.
export function PushAsk() {
  const [open, setOpen] = useState(false)
  const { busy, error, turnOn } = useTurnOn(() => setOpen(false))
  useEffect(() => {
    if (!(isStandalone() || (platform() === 'android' && inBrowser())) || pushState() !== 'ask' || saidLater()) return
    const t = setTimeout(() => setOpen(true), 1200)
    return () => clearTimeout(t)
  }, [])
  if (!open) return null
  function later() {
    try { localStorage.setItem(LATER, String(Date.now())) } catch { /* private browsing */ }
    setOpen(false)
  }
  return (
    <div className="app fixed inset-0 z-50 flex items-end justify-center bg-deep/75">
      <section role="dialog" aria-modal="true" aria-labelledby="push-title" className="rise flex w-full max-w-[480px] flex-col gap-4 rounded-t-[28px] bg-white px-6 pt-7 pb-[calc(24px+env(safe-area-inset-bottom))] text-lg leading-snug text-forest">
        <h2 id="push-title" className="text-[1.875rem] leading-tight font-black">Turn on notifications?</h2>
        <p>Zeus will remind you before a payment is due, and tell you when it is confirmed, when your cash-out is sent and when a new ajor opens.</p>
        <Notice>{error}</Notice>
        <Button disabled={busy} onClick={turnOn}>{busy ? 'Please wait…' : 'Turn on'}</Button>
        <button type="button" onClick={later} className="min-h-[44px] font-bold underline underline-offset-4">Not now</button>
      </section>
    </div>
  )
}

// The same choice inside Alerts, for people who said "Not now"
export function PushSetting() {
  const [state, setState] = useState<PushState | null>(null)
  const { busy, error, turnOn } = useTurnOn(setState)
  useEffect(() => setState(pushState()), [])
  if (state === 'ask') return (
    <section className="mb-6 flex flex-col gap-3 rounded-3xl bg-panel p-5">
      <h2 className="text-lg">Notifications are off on this phone</h2>
      <Notice>{error}</Notice>
      <Button disabled={busy} onClick={turnOn}>{busy ? 'Please wait…' : 'Turn on'}</Button>
    </section>
  )
  if (state === 'blocked') return <p className="mb-6 rounded-3xl bg-panel p-5">Notifications are blocked. To get them, open your phone&apos;s settings, find Zeus Ajor and allow notifications.</p>
  return null
}
