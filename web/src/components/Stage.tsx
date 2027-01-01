'use client'

import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import type { createStage } from '@/three/stage'

export type StageApi = Awaited<ReturnType<typeof createStage>>
export type StageSlot = { n: number; open?: boolean; empty?: boolean; mine?: boolean; paid?: boolean }
type Props = {
  view: 'circle' | 'close' | 'purse' | 'podium'
  slots: StageSlot[]
  coins?: number
  podium?: string[]
  onTap: (slot: number) => void
  api?: RefObject<StageApi | null>
  onReady?: () => void
  touch?: string
  lazy?: boolean
  height?: number
  className?: string
  children?: ReactNode
}

// The live 3D picture. A still image shows until it loads, and stays if the phone can't draw 3D.
export default function Stage({ view, slots, coins = 4, podium, onTap, api, onReady, touch, lazy, height, className = '', children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const tap = useRef(onTap)
  const ready = useRef(onReady)
  const [stage, setStage] = useState<StageApi | null>(null)
  const [near, setNear] = useState(!lazy)
  useEffect(() => { // further down a page, wait until it is almost on screen
    if (near) return
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true) }, { threshold: 0.35 })
    o.observe(box.current!)
    return () => o.disconnect()
  }, [near])
  useEffect(() => { tap.current = onTap; ready.current = onReady })

  useEffect(() => {
    if (!near) return
    let gone = false
    let made: StageApi | null = null
    Promise.resolve(document.fonts?.load('900 90px "Red Hat Display"')).catch(() => {})
      .then(() => import('@/three/stage'))
      .then((m) => (gone ? null : m.createStage(box.current!, { onTap: (n: number) => tap.current(n), touch })))
      .then((s) => { if (!s) return; if (gone) return s.destroy(); made = s; setStage(s) })
      .catch((e) => console.warn('3D is not available, showing a picture instead.', e))
    return () => { gone = true; made?.destroy(); setStage(null) }
  }, [touch, near])

  const key = JSON.stringify(slots)
  useEffect(() => { if (stage && slots.length) stage.setCircle(slots) }, [stage, key]) // eslint-disable-line react-hooks/exhaustive-deps
  const had = useRef<{ stage: StageApi; coins: number } | null>(null)
  useEffect(() => { // a confirmed payment drops new coins
    if (!stage) return
    if (had.current?.stage === stage && coins > had.current.coins) stage.rain(coins - had.current.coins)
    else stage.setPile(coins)
    had.current = { stage, coins }
  }, [stage, coins])
  const colors = podium?.join()
  useEffect(() => { if (colors) stage?.setPodium(colors.split(',')) }, [stage, colors])
  useEffect(() => { stage?.show(view) }, [stage, view])
  useEffect(() => { if (api) api.current = stage; if (stage) ready.current?.() }, [stage, api])

  const still = { circle: 'hero', close: 'hero', purse: 'tile', podium: 'podium' }[view]
  return (
    <div ref={box} style={height === undefined ? undefined : { height: `${height}%` }} className={`relative [&_canvas]:absolute [&_canvas]:inset-0 [&_canvas]:h-full [&_canvas]:w-full [&_canvas]:cursor-grab ${height === 0 ? 'overflow-hidden' : ''} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {!stage && <img src={`/3d/${still}.webp`} alt="" className="absolute inset-0 h-full w-full object-contain p-2" />}
      {children}
    </div>
  )
}
