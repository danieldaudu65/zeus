'use client'

import { useEffect } from 'react'
import type { ReactNode } from 'react'

type From = 'up' | 'left' | 'right' | 'pop'

// Its children move in one after the other as they are reached
export default function Reveal({ from = 'up', className = '', children }: { from?: From; className?: string; children: ReactNode }) {
  return <div data-in-each={from} className={className}>{children}</div>
}

/*
 * Put once on a page. Moves in everything marked data-in, and every child of data-in-each.
 * Things below the screen wait, move in when reached, and wait again once they are below it,
 * so the motion plays each time someone scrolls down. Without JavaScript it all simply shows.
 */
export function ScrollMotion() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const items = new Set<HTMLElement>()
    const add = (el: HTMLElement) => { if (!items.has(el)) { items.add(el); leave.observe(el); enter.observe(el) } }
    const enter = new IntersectionObserver((seen) => seen.forEach((e) => { if (e.isIntersecting) delete (e.target as HTMLElement).dataset.wait }), { rootMargin: '0px 0px -10% 0px' })
    const leave = new IntersectionObserver((seen) => seen.forEach((e) => { if (!e.isIntersecting && e.boundingClientRect.top >= window.innerHeight) (e.target as HTMLElement).dataset.wait = '' }))
    const scan = () => {
      document.querySelectorAll<HTMLElement>('[data-in-each]').forEach((box) => Array.from(box.children).forEach((child, i) => {
        const el = child as HTMLElement
        if (items.has(el)) return
        el.dataset.in = box.dataset.inEach
        el.style.setProperty('--late', `${Math.min(i, 5) * 70}ms`)
      }))
      document.querySelectorAll<HTMLElement>('[data-in]').forEach(add)
    }
    scan()
    const more = new MutationObserver(scan) // parts that come later, when the ajors have loaded
    more.observe(document.body, { childList: true, subtree: true })
    return () => { more.disconnect(); enter.disconnect(); leave.disconnect(); items.forEach((el) => delete el.dataset.wait) }
  }, [])
  return null
}
