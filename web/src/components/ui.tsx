'use client'

import { useEffect, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, FormEvent, ReactNode } from 'react'
import { messageOf } from '@/lib/api'
import Picker from './Picker'
import type { Option } from './Picker'

export function Logo({ size = 30, text = true }: { size?: number; text?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/icon.svg" width={size} height={size} alt={text ? '' : 'Zeus Ajor'} />
      {text && <span className="font-extrabold tracking-tight" style={{ fontSize: size * 0.6 }}>Zeus Ajor</span>}
    </span>
  )
}

const looks = { go: 'key', dark: 'key key-dark', white: 'key key-white', line: 'min-h-12 rounded-2xl border-2 border-current bg-transparent' }
export function Button({ look = 'go', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof looks }) {
  return <button type="button" {...props} className={`px-5 text-[1.0625rem] font-extrabold ${looks[look]} ${className}`} />
}

export const Bar = ({ part, whole, className = 'bg-go', track = 'bg-forest' }: { part: number; whole: number; className?: string; track?: string }) => (
  <div className={`h-3 overflow-hidden rounded-full ${track}`}>
    <div className={`h-full rounded-full transition-[width] duration-1000 ease-out ${className}`} style={{ width: `${Math.min(100, whole ? (part / whole) * 100 : 0)}%` }} />
  </div>
)

export const Notice = ({ children }: { children: ReactNode }) =>
  children ? <p role="alert" className="rounded-xl bg-[#ffe1dc] px-4 py-3 text-base font-bold text-[#7a1408]">{children}</p> : null

export const Loading = ({ error, retry }: { error: string; retry: () => void }) =>
  error ? <div className="flex flex-col items-start gap-3 py-8"><Notice>{error}</Notice><Button look="line" onClick={retry}>Try again</Button></div>
    : <p className="py-10" role="status">Loading…</p>

export type FieldInfo = {
  name: string; label: string; type?: string; value?: string; hint?: string; optional?: boolean
  options?: Option[]; inputMode?: 'numeric' | 'decimal' | 'tel'; maxLength?: number; autoComplete?: string
}
export function Field({ name, label, type = 'text', value, hint, optional, options, ...rest }: FieldInfo) {
  const look = 'mt-1.5 block h-13 w-full rounded-xl border-2 border-[#6fa583] bg-white px-4 text-[1.0625rem] text-forest'
  if (options) return <Choice name={name} label={label} value={value} hint={hint} options={options} />
  return (
    <label className="block text-base font-bold">
      {label}{optional && <span className="font-medium"> (optional)</span>}
      <input name={name} type={type} defaultValue={value} required={!optional} className={look} {...rest} />
      {hint && <span className="mt-1 block text-[0.9375rem] font-medium">{hint}</span>}
    </label>
  )
}

function Choice({ name, label, value, hint, options }: { name: string; label: string; value?: string; hint?: string; options: Option[] }) {
  const [chosen, setChosen] = useState(value)
  const now = options.find((o) => o.value === chosen) ?? options[0]
  return (
    <div>
      <input type="hidden" name={name} value={now?.value ?? ''} />
      <Picker inline label={label} options={options} value={now?.value ?? ''} onChange={setChosen} />
      {hint && <p className="mt-1 text-[0.9375rem]">{hint}</p>}
    </div>
  )
}

export type Ask = {
  title: string; text?: string; fields?: FieldInfo[]; button: string
  run: (values: Record<string, string>) => Promise<unknown>
}
// One window for every admin action that needs details or a second look
export function AskWindow({ ask, close }: { ask: Ask; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const missing = ask.fields?.find((f) => f.options && !f.optional && !values[f.name])
    if (missing) return setError(`${missing.label}: choose one first.`)
    setBusy(true)
    setError('')
    try { await ask.run(values); close() } catch (err) { setError(messageOf(err)); setBusy(false) }
  }
  return (
    <dialog ref={ref} onClose={close} aria-labelledby="ask-title" className="m-auto w-[min(440px,calc(100vw-32px))] rounded-3xl p-6 text-forest backdrop:bg-deep/75">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <h2 id="ask-title" className="text-2xl">{ask.title}</h2>
        {ask.text && <p className="whitespace-pre-line">{ask.text}</p>}
        {ask.fields?.map((f) => <Field key={f.name} {...f} />)}
        <Notice>{error}</Notice>
        <div className="flex gap-3">
          <Button type="submit" look="dark" disabled={busy} className="flex-1">{busy ? 'Saving…' : ask.button}</Button>
          <Button look="line" onClick={() => ref.current?.close()}>Cancel</Button>
        </div>
      </form>
    </dialog>
  )
}

export function CopyButton({ text, label, look = 'go', className }: { text: string; label: string; look?: 'go' | 'dark' | 'line'; className?: string }) {
  const [state, setState] = useState('')
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState('Copied') } catch { setState('Could not copy') }
    setTimeout(() => setState(''), 2000)
  }
  return <Button look={look} className={className} onClick={copy}>{state || label}</Button>
}

export type Invite = { name: string; code: string; extra?: string; phone?: string; slots?: string[] }
// The message an admin sends to someone who needs to set a PIN
export function InviteCard({ invite, close }: { invite: Invite; close: () => void }) {
  const message = `Hi ${invite.name}, your Zeus Ajor account is ready.${invite.extra ? ` ${invite.extra}` : ''}${invite.slots?.length ? ` You have ${invite.slots.join(', and ')}. You will see it when you sign in.` : ''}\n\n1. Open ${window.location.origin}/sign-in on your phone and install the app.\n2. Open Zeus Ajor from your home screen and choose "First time here".\n\nYour code: ${invite.code}\n\nIt works once, for 3 days. Don't share it.`
  return (
    <section className="flex flex-col items-start gap-3 rounded-3xl bg-mist p-6">
      <h2 className="text-xl">Send this to {invite.name} on WhatsApp</h2>
      <p className="whitespace-pre-line">{message}</p>
      <div className="flex flex-wrap gap-3">{invite.phone && <a className="key flex items-center px-5 text-[1.0625rem]" href={`https://wa.me/${invite.phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Open WhatsApp</a>}<CopyButton text={message} label="Copy message" look="dark" /><Button look="line" onClick={close}>Done</Button></div>
    </section>
  )
}
