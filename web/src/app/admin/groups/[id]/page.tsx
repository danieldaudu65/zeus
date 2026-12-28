'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { API, api, useLoad } from '@/lib/api'
import { AskWindow, Bar, Button, CopyButton, Loading } from '@/components/ui'
import type { Ask } from '@/components/ui'
import { day, every, fromLagos, lagosNow, moment, naira } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { AdminGroup, AdminSlot, Member } from '@/lib/types'

export default function Group() {
  const { id } = useParams<{ id: string }>()
  const base = `/admin_groups/${id}`
  const { user } = useSession()
  const { data, error, reload } = useLoad<AdminGroup>(base)
  const members = useLoad<{ members: Member[] }>('/admin_members')
  const [ask, setAsk] = useState<Ask | null>(null)
  if (!data) return <Loading error={error} retry={reload} />
  const { group: g, slots, cashOut } = data
  const active = g.status === 'active'
  const send = (path: string, method = 'POST') => async (body: unknown) => { await api(path, method, body); await reload() }

  const stand = (s: AdminSlot) => {
    if (!s.userId) return 'Open'
    if (s.owed) return `${naira(s.owed)} to pay${s.oldDebt ? `, ${naira(s.oldDebt)} of it old` : ''}`
    return s.credit ? `Paid, ${naira(s.credit)} ahead` : active ? 'Paid' : ''
  }

  const assign = (s: AdminSlot) => setAsk({
    title: s.userId ? `Change who holds slot ${s.number}` : `Give out slot ${s.number}`, button: 'Save',
    text: active ? `The new person takes over this slot's balance: ${stand(s)}.` : undefined,
    fields: [{ name: 'userId', label: 'Member', value: s.userId || '', optional: !active, options: [{ value: '', label: active ? 'Choose a member' : 'No one, keep it open' }, ...(members.data?.members ?? []).map((m) => ({ value: m.id, label: `${m.name} (${m.phone.slice(-4)})` }))] }],
    run: send(`${base}/slots/${s.number}`, 'PUT'),
  })
  const pay = (s: AdminSlot) => setAsk({
    title: `Add a payment from ${s.name}`, button: 'Add payment', text: 'For money you have already seen in the bank.',
    fields: [
      { name: 'amount', label: 'Amount (₦)', inputMode: 'decimal', value: s.owed ? String(s.owed / 100) : '' },
      { name: 'time', label: 'When was it sent?', type: 'datetime-local', value: lagosNow(), hint: 'This decides if it was on time.' },
      { name: 'reference', label: 'Transfer reference', optional: true, maxLength: 80 },
    ],
    run: (v) => send('/admin_payments')({ group: g.id, slotNumber: s.number, amount: v.amount.replace(/[₦,\s]/g, ''), transferredAt: fromLagos(v.time), reference: v.reference }),
  })
  const fee = (s: AdminSlot) => setAsk({
    title: `Late fee for ${s.name}`, button: 'Save',
    fields: [
      { name: 'what', label: 'Action', options: [{ value: 'add', label: 'Add a fee' }, { value: 'waive', label: 'Remove a fee' }] },
      { name: 'amount', label: 'Amount (₦)', inputMode: 'decimal', value: '1000' },
      { name: 'reason', label: 'Reason', hint: 'The member will see this.' },
    ],
    run: (v) => send(`${base}/slots/${s.number}/fee`)({ amount: v.amount.replace(/[₦,\s]/g, ''), reason: v.reason, waive: v.what === 'waive' }),
  })
  const date = (s: AdminSlot) => setAsk({
    title: `Move slot ${s.number}'s cash-out`, button: 'Move date', text: 'Every later date moves by the same number of days, and all members are told.',
    fields: [{ name: 'date', label: 'New date', type: 'date', value: s.date }, { name: 'reason', label: 'Reason', hint: 'Members will see this.' }],
    run: send(`${base}/slots/${s.number}/date`),
  })

  const link = 'min-h-11 px-1 font-bold underline underline-offset-4'
  return (
    <div className="flex flex-col gap-10">
      <header>
        <h1 className="text-3xl">{g.name}</h1>
        <p>{naira(g.contributionKobo)} {g.frequency}, {naira(g.payoutKobo)} {every(g)}, {g.slotsCount} slots. Zeus keeps {naira(g.marginKobo)} a round if everyone pays.</p>
      </header>

      {g.status === 'filling' && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-mist p-6">
          <p>{slots.some((s) => !s.userId) ? `Open slots: ${slots.filter((s) => !s.userId).map((s) => s.number).join(', ')}` : 'Every slot is filled.'}</p>
          <Button disabled={slots.some((s) => !s.userId)} onClick={() => setAsk({ title: 'Start this ajor?', button: 'Start round 1', text: `Every member will owe ${naira(g.roundDueKobo)} for each slot, due by ${day(slots[0].date)}.`, run: send(`${base}/start`) })}>Start ajor</Button>
        </section>
      )}

      {cashOut && (
        <section className="grid items-center gap-6 rounded-3xl bg-forest p-6 text-white md:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl">{cashOut.done ? `Slot ${cashOut.number} has been paid` : `Slot ${cashOut.number}, ${cashOut.name}, cashes out ${day(cashOut.date)}`}</h2>
            <Bar part={g.collectedKobo} whole={g.potKobo} track="bg-line" />
            <p>{naira(g.collectedKobo)} of {naira(g.potKobo)} is in for round {g.currentRound}.</p>
            {!cashOut.done && cashOut.owedKobo > 0 && <p>They owe {naira(cashOut.owedKobo)}, so send <strong>{naira(cashOut.payKobo)}</strong> instead of {naira(cashOut.payoutKobo)}.</p>}
            {!cashOut.done && cashOut.problems.length > 0 && <ul className="list-disc pl-5">{cashOut.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          </div>
          {cashOut.done
            ? <Button onClick={() => setAsk({ title: g.currentRound === g.slotsCount ? 'Finish this ajor?' : `Start round ${g.currentRound + 1}?`, button: g.currentRound === g.slotsCount ? 'Finish' : 'Start round', text: 'Settle any debts first if you want to pause here.', run: send(`${base}/next-round`) })}>{g.currentRound === g.slotsCount ? 'Finish ajor' : 'Start next round'}</Button>
            : (!cashOut.problems.length || user?.role === 'super_admin') && (
              <Button onClick={() => setAsk({
                title: `Record ${naira(cashOut.payKobo)} to ${cashOut.name}`, button: 'Record cash-out',
                text: `Send the money from your bank first. This only records it.${cashOut.problems.length ? `\n\nNot ready: ${cashOut.problems.join(' ')}` : ''}`,
                fields: [{ name: 'reference', label: 'Transfer reference', maxLength: 80 }, ...(cashOut.problems.length ? [{ name: 'overrideReason', label: 'Why pay anyway?' }] : [])],
                run: (v) => send(`${base}/cash-out`)({ ...v, expectedKobo: cashOut.payKobo }),
              })}>{cashOut.problems.length ? 'Pay anyway' : 'Record cash-out'}</Button>
            )}
        </section>
      )}

      <section>
        <h2 className="mb-2 text-2xl">Slots</h2>
        <ol>
          {slots.map((s) => (
            <li key={s.id} className="grid grid-cols-[32px_1fr] items-center gap-x-3 border-b border-[#b5dcc2] py-3 md:grid-cols-[32px_1.2fr_1fr_310px]">
              <span className="text-xl font-extrabold">{s.number}</span>
              <span><strong className="font-extrabold">{s.name}</strong><span className="block text-[15px]">{s.cashedOut ? 'Cashed out' : day(s.date)}{s.date !== s.originalDate && !s.cashedOut && `, first set for ${day(s.originalDate)}`}{s.userId && !s.verified && ', not verified'}</span></span>
              <span className={`col-start-2 md:col-start-auto ${s.oldDebt ? 'font-extrabold text-[#a3210f]' : ''}`}>{stand(s)}</span>
              <span className="col-start-2 flex flex-wrap gap-x-4 md:col-start-auto md:justify-end">
                {s.userId && g.status !== 'completed' && <button className={link} onClick={() => pay(s)}>Add payment</button>}
                {active && <button className={link} onClick={() => fee(s)}>Fee</button>}
                {!s.cashedOut && g.status !== 'completed' && <><button className={link} onClick={() => date(s)}>Date</button><button className={link} onClick={() => assign(s)}>{s.userId ? 'Change' : 'Give out'}</button></>}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-10 md:grid-cols-2">
        {data.roster && (
          <section className="flex flex-col gap-3">
            <h2 className="text-2xl">Roster for WhatsApp</h2>
            <pre className="rounded-2xl bg-mist p-4 font-sans text-[15px] leading-relaxed whitespace-pre-wrap">{data.roster}</pre>
            <CopyButton text={data.roster} label="Copy roster" />
          </section>
        )}
        {data.board.length > 0 && (
          <section>
            <h2 className="mb-2 text-2xl">Rank</h2>
            <ol>{data.board.map((p) => <li key={p.id} className="flex gap-3 border-b border-[#b5dcc2] py-2.5"><span className="w-7 font-extrabold">{p.place}</span><span className="flex-1">{p.name}{!p.canWin && ' (admin, no gift)'}</span><strong>{p.points}</strong></li>)}</ol>
          </section>
        )}
      </div>

      {data.payments.length > 0 && (
        <section>
          <h2 className="mb-2 text-2xl">Latest payments</h2>
          <ul>
            {data.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-5 border-b border-[#b5dcc2] py-2">
                <span className="min-w-[180px] flex-1"><strong className="font-extrabold">{naira(p.amountKobo)}</strong> {p.name}<span className="block text-[15px]">{moment(p.at)}</span></span>
                {p.receipt && <a className="py-2.5 font-bold underline underline-offset-4" href={`${API}/member/receipts/${p.receipt}`} target="_blank" rel="noreferrer">Receipt</a>}
                {p.status === 'reversed' ? <span>Reversed</span> : <button className={link} onClick={() => setAsk({
                  title: `Reverse ${naira(p.amountKobo)} from ${p.name}?`, button: 'Reverse payment', text: 'Use this when a payment was confirmed by mistake. The record stays, with a reversal beside it.',
                  fields: [{ name: 'reason', label: 'Reason', hint: 'The member will see this.' }], run: send(`/admin_payments/${p.id}/reverse`),
                })}>Reverse</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {ask && <AskWindow ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}
