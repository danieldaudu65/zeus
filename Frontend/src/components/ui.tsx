import { useEffect, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, FormEvent, ReactNode } from 'react'
import { messageOf } from '../api'

export function Logo({ size = 34, text = true }: { size?: number; text?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/icon.svg" width={size} height={size} alt={text ? '' : 'Zeus Ajor'} />
      {text && <span className="font-extrabold tracking-tight" style={{ fontSize: size * 0.6 }}>Zeus Ajor</span>}
    </span>
  )
}

const looks = {
  go: 'bg-go text-night',
  navy: 'bg-navy text-white',
  line: 'border-2 border-current bg-transparent',
}
export function Button({ look = 'go', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof looks }) {
  return <button type="button" {...props} className={`min-h-12 rounded-2xl px-5 text-[17px] font-extrabold ${looks[look]} ${className}`} />
}

export const Bar = ({ part, whole, className = 'bg-go', track = 'bg-navy' }: { part: number; whole: number; className?: string; track?: string }) => (
  <div className={`h-3 overflow-hidden rounded-full ${track}`}>
    <div className={`h-full rounded-full ${className}`} style={{ width: `${Math.min(100, whole ? (part / whole) * 100 : 0)}%` }} />
  </div>
)

export const Notice = ({ children }: { children: ReactNode }) =>
  children ? <p role="alert" className="rounded-xl bg-[#ffe1dc] px-4 py-3 text-base font-bold text-[#7a1408]">{children}</p> : null

export const Loading = ({ error, retry }: { error: string; retry: () => void }) =>
  error ? <div className="flex flex-col items-start gap-3 py-8"><Notice>{error}</Notice><Button look="line" onClick={retry}>Try again</Button></div>
    : <p className="py-10" role="status">Loading…</p>

export type FieldInfo = {
  name: string; label: string; type?: string; value?: string; hint?: string; optional?: boolean
  options?: { value: string; label: string }[]; inputMode?: 'numeric' | 'decimal' | 'tel'; maxLength?: number; autoComplete?: string
}
export function Field({ name, label, type = 'text', value, hint, optional, options, ...rest }: FieldInfo) {
  const look = 'mt-1.5 block h-13 w-full rounded-xl border-2 border-[#8b95c9] bg-white px-4 text-[17px] text-navy'
  return (
    <label className="block text-base font-bold">
      {label}{optional && <span className="font-medium"> (optional)</span>}
      {options
        ? <select name={name} defaultValue={value} required={!optional} className={look}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : <input name={name} type={type} defaultValue={value} required={!optional} className={look} {...rest} />}
      {hint && <span className="mt-1 block text-[15px] font-medium">{hint}</span>}
    </label>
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
    setBusy(true)
    setError('')
    try { await ask.run(values); close() } catch (err) { setError(messageOf(err)); setBusy(false) }
  }
  return (
    <dialog ref={ref} onClose={close} aria-labelledby="ask-title" className="m-auto w-[min(440px,calc(100vw-32px))] rounded-3xl p-6 text-navy backdrop:bg-night/70">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <h2 id="ask-title" className="text-2xl">{ask.title}</h2>
        {ask.text && <p className="whitespace-pre-line">{ask.text}</p>}
        {ask.fields?.map((f) => <Field key={f.name} {...f} />)}
        <Notice>{error}</Notice>
        <div className="flex gap-3">
          <Button type="submit" look="navy" disabled={busy} className="flex-1">{busy ? 'Saving…' : ask.button}</Button>
          <Button look="line" onClick={() => ref.current?.close()}>Cancel</Button>
        </div>
      </form>
    </dialog>
  )
}

export function CopyButton({ text, label, look = 'go', className }: { text: string; label: string; look?: 'go' | 'navy' | 'line'; className?: string }) {
  const [state, setState] = useState('')
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState('Copied') } catch { setState('Could not copy') }
    setTimeout(() => setState(''), 2000)
  }
  return <Button look={look} className={className} onClick={copy}>{state || label}</Button>
}
