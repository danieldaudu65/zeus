'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { api, messageOf, useLoad } from '@/lib/api'
import Picker from '@/components/Picker'
import { AskWindow, Button, Loading, Notice } from '@/components/ui'
import type { Ask } from '@/components/ui'
import { moment } from '@/lib/format'

type Choice = { to: string; label: string; one: boolean; people: number; notJoined: number; alertsOn: number }
type DeskData = { choices: Choice[]; sent: { id: string; at: string; by?: string; text: string; label: string; people: number }[]; remindersRan: string | null }
const MAX = 300
const TWO_HOURS = 2 * 60 * 60 * 1000
const count = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`

// Who will get it, in words, so an admin knows before sending
function reach(c: Choice) {
  if (!c.people) return c.to === 'owing' ? 'Nobody who has signed up has anything to pay right now.' : 'Nobody here has signed up yet, so nobody can read it.'
  if (c.one) return c.alertsOn ? 'It will show on their phone.' : 'Their notifications are off. They will see it in Alerts when they open the app.'
  const off = c.people - c.alertsOn
  return `${count(c.people)} will get it. ${c.alertsOn} will see it on their phone.${off ? ` ${off} ${off === 1 ? 'has' : 'have'} notifications off and will see it in Alerts.` : ''}${c.notJoined ? ` ${c.notJoined} ${c.notJoined === 1 ? 'has' : 'have'} not signed up, so tell them on WhatsApp.` : ''}`
}

// "Message" on the Members page opens this with the person chosen
export default function Messages() {
  return <Suspense><Desk /></Suspense>
}

function Desk() {
  const { data, error, reload } = useLoad<DeskData>('/admin_messages')
  const asked = useSearchParams().get('to')
  const [to, setTo] = useState(asked ?? 'all')
  const [text, setText] = useState('')
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState('')
  const [ask, setAsk] = useState<Ask | null>(null)
  if (!data) return <Loading error={error} retry={reload} />
  const chosen = data.choices.find((c) => c.to === to) ?? data.choices[0]
  const working = data.remindersRan && Date.now() - +new Date(data.remindersRan) < TWO_HOURS

  function send() {
    setDone(''); setProblem('')
    if (!text.trim()) return setProblem('Write your message first.')
    setAsk({
      title: chosen.one ? `Send to ${chosen.label}?` : `Send to ${count(chosen.people)}?`, button: 'Send',
      text: `"${text.trim()}"\n\nTo: ${chosen.label}. It can't be taken back after sending.`,
      run: async () => {
        const r = await api<{ people: number; phones: number }>('/admin_messages', 'POST', { to: chosen.to, text: text.trim() })
        setText(''); setDone(`Sent to ${count(r.people)}. It went out to ${r.phones} ${r.phones === 1 ? 'phone' : 'phones'}.`)
        await reload().catch((e: unknown) => setProblem(messageOf(e)))
      },
    })
  }

  return (
    <div className="flex max-w-[640px] flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl">Send a message</h1>
        <Picker label="Who should get it?" value={chosen.to} onChange={(v) => { setTo(v); setDone('') }} options={data.choices.map((c) => ({ value: c.to, label: c.label, note: c.one ? undefined : count(c.people) }))} />
        <p className="-mt-1 text-[0.9375rem]">{reach(chosen)}</p>
        <label className="block text-base font-bold">Message
          <textarea value={text} onChange={(e) => { setText(e.target.value); setDone('') }} maxLength={MAX} rows={4} className="mt-1.5 block w-full rounded-xl border-2 border-[#6fa583] bg-white px-4 py-3 text-[16px] leading-snug font-medium text-forest" />
          <span className="mt-1 block text-[0.9375rem] font-medium">{text.length} of {MAX} letters{chosen.to.startsWith('ajor:') && '. The ajor name is added in front.'}</span>
        </label>
        <Notice>{problem}</Notice>
        {done && <p role="status" className="rounded-xl bg-go px-4 py-3 font-bold text-deep">{done}</p>}
        <Button look="dark" disabled={!chosen.people} onClick={send}>Send</Button>
      </section>

      <section>
        <h2 className="mb-2 text-2xl">Zeus sends these by itself</h2>
        <p className={`mb-3 rounded-xl px-4 py-3 ${working ? 'bg-mist' : 'bg-[#ffe9b8] text-[#5c3b00]'}`}>{working ? `Payment reminders are working. Last check: ${moment(data.remindersRan!)}.`
          : data.remindersRan ? `Payment reminders have stopped. Last check: ${moment(data.remindersRan)}. Check the cron job in your hosting.` : 'Payment reminders have not run yet. They need the cron job in your hosting. Everything else below works without it.'}</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li><strong>The member:</strong> payment confirmed, not confirmed or reversed, cash-out sent, a slot given or taken back, a late fee, verified, a request refused.</li>
          <li><strong>Everyone in that ajor:</strong> a new round, a slot paid, a date moved, terms changed, ajor complete.</li>
          <li><strong>Those who still have to pay:</strong> a reminder the day before, on the day, and after 6 PM.</li>
          <li><strong>Admins:</strong> a new receipt, a request to join, someone signed up.</li>
        </ul>
      </section>

      {data.sent.length > 0 && (
        <section>
          <h2 className="mb-1 text-2xl">Sent before</h2>
          <ul>{data.sent.map((m) => <li key={m.id} className="border-b border-[#b5dcc2] py-3"><p>{m.text}</p><p className="text-[0.9375rem]">{m.label}, {count(m.people)}. {moment(m.at)}{m.by && `, by ${m.by}`}</p></li>)}</ul>
        </section>
      )}
      {ask && <AskWindow ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}
