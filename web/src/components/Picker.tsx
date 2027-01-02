'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

export type Option = { value: string; label: string; note?: string }
type Props = {
  label: string; hideLabel?: boolean; options: Option[]; value: string; onChange: (value: string) => void
  inline?: boolean // opens in the page instead of over it, for windows that would cut it off
  dark?: boolean
}

// Our own dropdown, used everywhere in place of the browser's. Works with touch, mouse and keyboard.
export default function Picker({ label, hideLabel, options, value, onChange, inline, dark }: Props) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const face = useRef<HTMLButtonElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [find, setFind] = useState('')
  const [at, setAt] = useState(0)
  const chosen = options.find((o) => o.value === value)
  const searchable = options.length > 12
  const shown = find ? options.filter((o) => `${o.label} ${o.note ?? ''}`.toLowerCase().includes(find.toLowerCase())) : options

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  useEffect(() => { // keep the marked row in sight, without moving the page
    const ul = list.current
    const row = ul?.children[at] as HTMLElement | undefined
    if (!open || !ul || !row) return
    if (row.offsetTop < ul.scrollTop) ul.scrollTop = row.offsetTop
    else if (row.offsetTop + row.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = row.offsetTop + row.offsetHeight - ul.clientHeight
  }, [open, at])

  function show() { setFind(''); setAt(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true) }
  function pick(o?: Option) { if (o) onChange(o.value); setOpen(false); face.current?.focus({ preventScroll: true }) }
  function keys(e: KeyboardEvent) {
    const typing = e.target instanceof HTMLInputElement
    if (!open) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show() } return }
    const last = shown.length - 1
    const to = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), ...(typing ? {} : { Home: 0, End: last }) }[e.key]
    if (to !== undefined) { e.preventDefault(); setAt(to) }
    else if (e.key === 'Enter' || (e.key === ' ' && !typing)) { e.preventDefault(); if (shown[at]) pick(shown[at]) }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pick() }
    else if (e.key === 'Tab') { if (!searchable || typing || e.shiftKey) setOpen(false) }
    else if (!typing && e.key.length === 1) { // type a few letters to jump
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now }
      const hit = shown.findIndex((o) => o.label.toLowerCase().replace(/^₦/, '').startsWith(typed.current.text))
      if (hit >= 0) setAt(hit)
    }
  }

  const mark = { 'aria-expanded': open, 'aria-controls': `${id}list`, 'aria-haspopup': 'listbox' as const, 'aria-activedescendant': open && shown[at] ? `${id}${at}` : undefined }
  return (
    <div ref={box} onKeyDown={keys} className={`picker ${dark ? 'picker-dark' : ''} ${inline ? '' : 'relative'} ${open ? 'z-20' : ''}`}>
      <span id={`${id}name`} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-base font-bold'}>{label}</span>
      <button ref={face} type="button" role="combobox" {...mark} aria-labelledby={`${id}name ${id}now`} disabled={!options.length} onClick={() => (open ? setOpen(false) : show())} className="picker-face">
        <span id={`${id}now`} className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3"><b className="truncate">{chosen?.label ?? 'Nothing to choose'}</b>{chosen?.note && <span className="text-[0.9375rem] font-medium">{chosen.note}</span>}</span>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
      </button>
      <div className={`fold ${inline ? '' : 'picker-over'}`} data-open={open} inert={!open}>
        <div>
          <div className="picker-list">
            {searchable && <input value={find} onChange={(e) => { setFind(e.target.value); setAt(0) }} role="combobox" {...mark} aria-label={`Search ${label.toLowerCase()}`} placeholder="Search" autoComplete="off" enterKeyHint="done" className="picker-find" />}
            <ul ref={list} id={`${id}list`} role="listbox" aria-labelledby={`${id}name`} className="relative max-h-[316px] overflow-y-auto overscroll-contain">
              {shown.map((o, i) => (
                <li key={o.value} id={`${id}${i}`} role="option" aria-selected={o.value === value} data-at={i === at} onPointerMove={() => i !== at && setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3"><b>{o.label}</b>{o.note && <span className="text-[0.9375rem]">{o.note}</span>}</span>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={o.value === value ? '' : 'invisible'}><path d="M4 13l5 5L20 6" /></svg>
                </li>
              ))}
            </ul>
            {!shown.length && <p className="px-4 py-3">No match</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
