'use client'

import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

const SPEED = 38 // pixels a second
const REST = 4000 // after a touch, before it moves again

// A row that glides sideways by itself, to the end and back, so people see there is more.
// Touching it stops it for a while. "still" stops it for good, once a choice is made.
export default function Glide({ still, children, className = '' }: { still: boolean; children: ReactNode; className?: string }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = row.current!
    if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0, last = 0, way = 1, at = el.scrollLeft, held = false
    let from = performance.now() + 1200
    const hold = () => { held = true }
    const free = () => { held = false; from = performance.now() + REST }
    const nudge = () => { from = performance.now() + REST }
    const step = (now: number) => {
      frame = requestAnimationFrame(step)
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const end = el.scrollWidth - el.clientWidth
      if (held || now < from || end < 8) { at = el.scrollLeft; return }
      at += way * SPEED * dt
      if (at >= end || at <= 0) { at = Math.max(0, Math.min(end, at)); way = at <= 0 ? 1 : -1; from = now + 1200 }
      el.scrollLeft = at
    }
    frame = requestAnimationFrame(step)
    el.addEventListener('pointerdown', hold)
    el.addEventListener('wheel', nudge, { passive: true })
    el.addEventListener('focusin', nudge)
    const ends = ['pointerup', 'pointercancel', 'touchend', 'touchcancel']
    for (const e of ends) window.addEventListener(e, free)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('pointerdown', hold); el.removeEventListener('wheel', nudge); el.removeEventListener('focusin', nudge)
      for (const e of ends) window.removeEventListener(e, free)
    }
  }, [still])
  return <div ref={row} className={className}>{children}</div>
}
