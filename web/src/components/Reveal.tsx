'use client'

import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

// Slides its children in when they are reached. Anything already on screen is left alone.
export default function Reveal({ className = '', children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current!
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return
    el.classList.add('veil')
    const watch = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      el.classList.add('unveil')
      el.classList.remove('veil')
      watch.disconnect()
    }, { rootMargin: '0px 0px -12% 0px' })
    watch.observe(el)
    return () => { watch.disconnect(); el.classList.remove('veil') }
  }, [])
  return <div ref={box} className={className}>{children}</div>
}
