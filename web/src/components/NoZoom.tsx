'use client'

import { useEffect } from 'react'

// iPhone Safari ignores user-scalable=no, so pinches are stopped here as well
export default function NoZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault()
    const pinch = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }
    const kinds = ['gesturestart', 'gesturechange', 'gestureend']
    kinds.forEach((k) => document.addEventListener(k, stop, { passive: false }))
    document.addEventListener('touchmove', pinch, { passive: false })
    return () => { kinds.forEach((k) => document.removeEventListener(k, stop)); document.removeEventListener('touchmove', pinch) }
  }, [])
  return null
}
