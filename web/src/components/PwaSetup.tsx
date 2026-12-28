'use client'

import { useEffect } from 'react'

// Turns on the offline page and faster opening. Only on the live site, so it never gets in the way of coding.
export default function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Offline mode is not available', e))
  }, [])
  return null
}
