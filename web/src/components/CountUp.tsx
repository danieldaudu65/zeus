'use client'

import { useEffect, useRef, useState } from 'react'

// Counts up the first time it is seen, and counts on when the number changes
export default function CountUp({ to, money, ms = 1100 }: { to: number; money?: boolean; ms?: number }) {
  const box = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const [shown, setShown] = useState(to)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(to); return }
    let frame = 0
    const start = from.current
    setShown(start)
    const watch = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      watch.disconnect()
      const began = performance.now()
      const step = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - began) / ms)) // the first frame can be stamped before we began
        const value = t === 1 ? to : Math.round(start + (to - start) * (1 - (1 - t) ** 3))
        from.current = value
        setShown(value)
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    })
    watch.observe(box.current!)
    return () => { watch.disconnect(); cancelAnimationFrame(frame) }
  }, [to, ms])
  const text = (n: number) => (money ? '₦' : '') + n.toLocaleString('en-NG')
  return <span ref={box}><span aria-hidden="true" className="tabular-nums">{text(shown)}</span><span className="sr-only">{text(to)}</span></span>
}
