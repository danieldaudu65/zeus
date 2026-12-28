'use client'

import { useState } from 'react'
import Link from 'next/link'
import { API, api, messageOf, useLoad } from '@/lib/api'
import { AskWindow, Bar, Button, InviteCard, Loading, Notice } from '@/components/ui'
import type { Ask, Invite } from '@/components/ui'
import RecordCard from '@/components/RecordCard'
import { day, moment, naira } from '@/lib/format'
import type { Today as TodayData } from '@/lib/types'

export default function Today() {
  const { data, error, reload } = useLoad<TodayData>('/admin_payments/today')
  const [ask, setAsk] = useState<Ask | null>(null)
  const [invite, setInvite] = useState<Invite | null>(null)
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  if (!data) return <Loading error={error} retry={reload} />

  async function confirm(id: string) {
    setBusy(id)
    setProblem('')
    try { await api(`/admin_payments/${id}/confirm`, 'POST', {}) } catch (e) { setProblem(messageOf(e)) }
    await reload()
    setBusy('')
  }

  return (
    <div className="flex flex-col gap-10">
      {invite && <InviteCard invite={invite} close={() => setInvite(null)} />}
      {data.requests.length > 0 && (
        <section>
          <h1 className="mb-4 text-3xl">{data.requests.length === 1 ? '1 person wants to join' : `${data.requests.length} people want to join`}</h1>
          <div className="grid gap-4 md:grid-cols-2">
            {data.requests.map((r) => (
              <article key={r.id} className="flex flex-col gap-3 rounded-3xl bg-forest p-5 text-white">
                <div className="flex justify-between gap-3">
                  <div><h2 className="text-lg">{r.name}</h2><p className="text-[15px] text-soft">+{r.phone}<br />{r.group}{r.member ? <><br />Already a member as {r.member}</> : <><br />New person</>}</p></div>
                  <p className="text-right text-[15px]">Slot<span className="block text-3xl leading-none font-extrabold">{r.slotNumber}</span></p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button onClick={() => setAsk({
                    title: `Let ${r.name} in?`, button: 'Approve',
                    text: `${r.member ? `This phone number belongs to ${r.member}.` : 'Speak to them on WhatsApp first, so you know who they are.'}${r.openSlots.includes(r.slotNumber) ? '' : `\n\nSlot ${r.slotNumber} is no longer open. Choose another one.`}`,
                    fields: [{ name: 'slotNumber', label: 'Slot', value: String(r.slotNumber), options: r.openSlots.map((n) => ({ value: String(n), label: `Slot ${n}` })) }],
                    run: async (v) => {
                      const done = await api<{ name: string; code: string | null; slotNumber: number; group: string }>(`/admin_requests/${r.id}/approve`, 'POST', v)
                      if (done.code) setInvite({ name: done.name, code: done.code, extra: `You have slot ${done.slotNumber} in ${done.group}.` })
                      await reload()
                    },
                  })}>Approve</Button>
                  <Button look="white" onClick={() => setAsk({ title: `Say no to ${r.name}?`, button: 'Say no', text: r.member ? 'They will see it in their alerts.' : 'They have no account yet, so tell them on WhatsApp.', run: async () => { await api(`/admin_requests/${r.id}/reject`, 'POST', {}); await reload() } })}>Say no</Button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <section>
        <h2 className="text-3xl">{data.waiting.length ? `${data.waiting.length} ${data.waiting.length === 1 ? 'receipt' : 'receipts'} to confirm` : 'All receipts are checked'}</h2>
        {data.waiting.length > 0 && <p className="mt-1 mb-4">Find each one in the bank before you confirm. A receipt image is not proof.</p>}
        <Notice>{problem}</Notice>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {data.waiting.map((p) => (
            <article key={p.id} className="flex flex-col gap-3 rounded-3xl bg-mist p-5">
              <div className="flex justify-between gap-3">
                <div><h2 className="text-lg">{p.name}</h2><p className="text-[15px]">{p.group}<br />Sent {moment(p.at)}{p.reference && <><br />Ref: {p.reference}</>}</p></div>
                <p className="text-2xl font-extrabold tracking-tight">{naira(p.amountKobo)}</p>
              </div>
              {p.receipt && <a href={`${API}/member/receipts/${p.receipt}`} target="_blank" rel="noreferrer" className="self-start py-1 font-bold underline underline-offset-4">Open receipt</a>}
              <div className="grid grid-cols-2 gap-2.5">
                <Button look="dark" disabled={!!busy} onClick={() => confirm(p.id)}>{busy === p.id ? 'Saving…' : 'Confirm'}</Button>
                <Button look="line" disabled={!!busy} onClick={() => setAsk({
                  title: `Reject ${naira(p.amountKobo)} from ${p.name}?`, button: 'Reject',
                  fields: [{ name: 'reason', label: 'Reason', value: 'The money has not reached the bank.', hint: 'The member will see this.' }],
                  run: async (v) => { await api(`/admin_payments/${p.id}/reject`, 'POST', v); await reload() },
                })}>Reject</Button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-2xl">Next cash-outs</h2>
        {!data.groups.length && <p>No ajor is running. <Link href="/admin/groups" className="font-bold underline underline-offset-4">Create or start one</Link></p>}
        <div className="grid gap-4 md:grid-cols-2">
          {data.groups.map((g) => (
            <Link key={g.id} href={`/admin/groups/${g.id}`} className="flex flex-col gap-3 rounded-3xl border-2 border-[#b5dcc2] p-5">
              <div><h3 className="text-lg">{g.name}</h3><p>{g.cashOut.done ? `Slot ${g.cashOut.number} is paid. Start the next round.` : `${g.cashOut.name}, slot ${g.cashOut.number}, on ${day(g.cashOut.date)}`}</p></div>
              <Bar part={g.collectedKobo} whole={g.potKobo} track="bg-mist" className="bg-[#1fa64a]" />
              <p className="text-[15px]">{naira(g.collectedKobo)} of {naira(g.potKobo)} is in.</p>
              {g.behind.length > 0 && <p className="text-[15px]"><strong>Still to pay:</strong> {g.behind.map((b) => `${b.name} ${naira(b.owedKobo)}`).join(', ')}</p>}
            </Link>
          ))}
        </div>
      </section>
      <RecordCard setAsk={setAsk} />
      {ask && <AskWindow ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}
