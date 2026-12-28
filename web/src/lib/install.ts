'use client'

import { useSyncExternalStore } from 'react'

// Same idea as cds-pass: phones use the installed app, laptops use the browser

interface InstallOffer extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
declare global { interface Window { __zeusInstall?: InstallOffer } }

let installed = false

export function isStandalone() {
  return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export type Platform = 'ios' | 'android' | 'inapp' | 'desktop'
export function platform(): Platform {
  const ua = navigator.userAgent
  // WhatsApp, Instagram and others open links in their own browser, which can't install apps
  if (/FBAN|FBAV|Instagram|WhatsApp|Twitter|TikTok|musical_ly|Line\/|; wv\)/i.test(ua)) return 'inapp'
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
  return /Android/i.test(ua) ? 'android' : 'desktop'
}

// Not asked for during "npm run dev", or on plain http, where installing is impossible
function state() {
  const need = process.env.NODE_ENV === 'production' && window.isSecureContext && platform() !== 'desktop' && !isStandalone()
  return [need, !!window.__zeusInstall, installed, platform()].join('|')
}

function listen(changed: () => void) {
  const done = () => { installed = true; window.__zeusInstall = undefined; changed() }
  const mode = matchMedia('(display-mode: standalone)')
  window.addEventListener('zeus-install', changed)
  window.addEventListener('appinstalled', done)
  mode.addEventListener('change', changed)
  return () => { window.removeEventListener('zeus-install', changed); window.removeEventListener('appinstalled', done); mode.removeEventListener('change', changed) }
}

export function useInstall() {
  const [need, canPrompt, justInstalled, where] = useSyncExternalStore(listen, state, () => 'wait|false|false|desktop').split('|')
  return { ready: need !== 'wait', need: need === 'true', canPrompt: canPrompt === 'true', justInstalled: justInstalled === 'true', where: where as Platform }
}

export async function promptInstall() {
  const offer = window.__zeusInstall
  if (!offer) return
  await offer.prompt()
  await offer.userChoice
  window.__zeusInstall = undefined
  window.dispatchEvent(new Event('zeus-install'))
}
