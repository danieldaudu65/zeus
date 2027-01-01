// Stands in for next/link and next/navigation
import { useMemo, useSyncExternalStore } from 'react'

let at = '/'
const watchers = new Set()
export function goTo(href) {
  const [before, hash] = href.split('#')
  if (before) at = before
  watchers.forEach((w) => w())
  if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView(), 60)
  else window.scrollTo(0, 0)
}
const watch = (w) => { watchers.add(w); return () => watchers.delete(w) }
const useAt = () => useSyncExternalStore(watch, () => at)
const router = { push: goTo, replace: goTo }

export const useRouter = () => router
export const usePathname = () => useAt().split('?')[0].replace(/(.)\/$/, '$1')
export const useSearchParams = () => { const q = useAt().split('?')[1] ?? ''; return useMemo(() => new URLSearchParams(q), [q]) }
export default function Link({ href, onClick, ...rest }) {
  return <a href={`#${href.replace(/[^a-z]+/gi, '-').replace(/^-|-$/g, '') || 'home'}`} {...rest} onClick={(e) => { e.preventDefault(); onClick?.(e); goTo(href) }} />
}
