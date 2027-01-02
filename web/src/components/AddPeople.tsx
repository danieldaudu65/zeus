'use client'

import { useState } from 'react'
import { api, messageOf } from '@/lib/api'
import { readPeople } from '@/lib/people'
import { Button, InviteCard, Notice } from './ui'
import type { Invite } from './ui'

type Added = { id: string; slotNumber: number; name: string; phone: string; joined: boolean }

// For an ajor people are already in: paste the list once, then send each person their code
export default function AddPeople({ groupId, slots, done }: { groupId: string; slots: number; done: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState<Added[]>([])
  const [made, setMade] = useState<Record<string, Invite>>({}) // kept while this page is open, so a message can be opened again
  const [invite, setInvite] = useState<Invite | null>(null)
  const lines = readPeople(text, slots)
  const good = lines.filter((l) => !l.problem)

  async function save() {
    setBusy(true); setError('')
    try {
      const { people } = await api<{ people: Added[] }>(`/admin_groups/${groupId}/people`, 'POST', { people: good.map(({ slot, name, phone }) => ({ slot, name, phone })) })
      setAdded(people); setText(''); await done()
    } catch (e) { setError(messageOf(e)) }
    setBusy(false)
  }
  async function makeCode(p: Added) {
    setBusy(true); setError('')
    try {
      const fresh = await api<{ code: string; slots?: string[] }>(`/admin_members/${p.id}/code`, 'POST')
      const message = { name: p.name, phone: p.phone, code: fresh.code, slots: fresh.slots }
      setInvite(message); setMade((m) => ({ ...m, [p.id]: message }))
    } catch (e) { setError(messageOf(e)) }
    setBusy(false)
  }

  if (!open) return <Button look="line" className="self-start" onClick={() => setOpen(true)}>Add people already in it</Button>
  const waiting = added.filter((p, i) => !p.joined && added.findIndex((x) => x.id === p.id) === i)
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-mist p-5">
      <div className="flex items-start justify-between gap-4"><h2 className="text-2xl">{added.length ? `${added.length} ${added.length === 1 ? 'slot' : 'slots'} filled` : 'Add people already in it'}</h2><button className="-mt-2 min-h-[44px] font-bold underline underline-offset-4" onClick={() => setOpen(false)}>Close</button></div>
      {added.length ? (
        <>
          <p>{waiting.length ? 'Send each person their code. When they sign in, this ajor is already there.' : 'They all use the app already, and have been told.'}</p>
          {Object.keys(made).length > 0 && <p>You can see a code again until you leave this page. After that, make a new one in Members.</p>}
          {invite && <InviteCard invite={invite} close={() => setInvite(null)} />}
          <ul>
            {waiting.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 border-b border-[#b5dcc2] py-1.5">
                <span><strong className="font-extrabold">{p.name}</strong><span className="block text-[0.9375rem]">+{p.phone}</span></span>
                <button disabled={busy} className="min-h-[44px] font-bold underline underline-offset-4" onClick={() => (made[p.id] ? setInvite(made[p.id]) : makeCode(p))}>{made[p.id] ? 'See code again' : 'Send code'}</button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p>Paste your WhatsApp list and put each phone number after the name. One person on each line.</p>
          <textarea aria-label="List of people" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={'1) Ada 08030000000\n2) Bola 08030000001'} className="w-full rounded-xl border-2 border-[#6fa583] bg-white px-4 py-3" />
          {lines.length > 0 && (
            <ul aria-label="What Zeus read">
              {lines.map((l, i) => <li key={i} className={`flex justify-between gap-3 border-b border-[#b5dcc2] py-1.5 ${l.problem ? 'text-[#a3210f]' : ''}`}><span><b>{l.slot}</b> {l.name || 'No name'}</span><span>{l.problem ?? l.phone}</span></li>)}
            </ul>
          )}
          {good.length < lines.length && <p>Lines in red are left out. Fix them above to add them.</p>}
          <Button look="dark" className="self-start" disabled={!good.length || busy} onClick={save}>{busy ? 'Adding…' : good.length ? `Add ${good.length} ${good.length === 1 ? 'person' : 'people'}` : 'Add people'}</Button>
        </>
      )}
      <Notice>{error}</Notice>
    </section>
  )
}
