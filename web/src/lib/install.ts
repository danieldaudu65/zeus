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

// Some Android phones can't install it (weak network, no Play services). They may use Zeus in Chrome instead.
const BROWSER = 'zeus-in-browser'
let browserOk = false // for phones that don't allow saving
export function inBrowser() {
  try { return browserOk || localStorage.getItem(BROWSER) === 'yes' } catch { return browserOk }
}
export function continueInBrowser() {
  browserOk = true
  try { localStorage.setItem(BROWSER, 'yes') } catch { /* private browsing: for this visit only */ }
  window.dispatchEvent(new Event('zeus-install'))
}

export type Platform = 'ios' | 'iosother' | 'android' | 'inapp' | 'desktop'
const isIphone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export function platform(): Platform {
  const ua = navigator.userAgent
  // WhatsApp, Instagram and others open links in their own browser, which can't install apps
  if (/FBAN|FBAV|Instagram|WhatsApp|Twitter|TikTok|musical_ly|Line\/|; wv\)/i.test(ua)) return 'inapp'
  // Chrome, Firefox, Edge, Opera, the Google app and DuckDuckGo on iPhone. The steps are written for Safari.
  if (isIphone()) return /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo/i.test(ua) ? 'iosother' : 'ios'
  return /Android/i.test(ua) ? 'android' : 'desktop'
}

// A link that opens this same page in the browser that can install Zeus: Safari on iPhone (iOS 17 or newer), Chrome on Android
export function rightBrowser() {
  const page = window.location.href.replace(/^https?:\/\//, '')
  return isIphone()
    ? { name: 'Safari', href: `x-safari-https://${page}` }
    : { name: 'Chrome', href: `intent://${page.split('#')[0]}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(window.location.href)};end` }
}

// Not asked for during "npm run dev", or on plain http, where installing is impossible
function state() {
  const need = process.env.NODE_ENV === 'production' && window.isSecureContext && platform() !== 'desktop' && !isStandalone() && !(platform() === 'android' && inBrowser())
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
