'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { API, api, ApiError, useLoad } from '@/lib/api'
import AddPeople from '@/components/AddPeople'
import { ajorBody, ajorFields } from '@/components/ajorForm'
import { AskWindow, Bar, Button, CopyButton, Loading } from '@/components/ui'
import type { Ask } from '@/components/ui'
import { day, every, fromLagos, lagosNow, moment, naira } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { AdminGroup, AdminSlot, Member } from '@/lib/types'

export default function Group() {
  const id = useSearchParams().get('id') ?? ''
  const base = `/admin_groups/${id}`
  const { user } = useSession()
  const { data, error, reload } = useLoad<AdminGroup>(base)
  const members = useLoad<{ members: Member[] }>('/admin_members')
  const [ask, setAsk] = useState<Ask | null>(null)
  const [told, setTold] = useState('')
  if (!data) return <Loading error={error} retry={reload} />
  const { group: g, slots, cashOut } = data
  const active = g.status === 'active'
  // Who in this ajor has signed up, so an admin knows who to follow up
  const person = (id: string | null) => members.data?.members.find((m) => m.id === id)
  const people = [...new Set(slots.map((s) => s.userId).filter(Boolean))].map(person).filter((m) => m && !m.noApp) as Member[]
  const signedUp = people.filter((m) => m.joined).length
  const send = (path: string, method = 'POST') => async (body: unknown) => { await api(path, method, body); await reload() }

  const stand = (s: AdminSlot) => {
    if (!s.userId) return 'Open'
    if (s.owed) return `${naira(s.owed)} to pay${s.oldDebt ? `, ${naira(s.oldDebt)} of it old` : ''}${s.feeOwed ? `, ${naira(s.feeOwed)} late fee` : ''}`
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
    run: async (v) => {
      const body = { group: g.id, slotNumber: s.number, amount: v.amount.replace(/[₦,\s]/g, ''), transferredAt: fromLagos(v.time), reference: v.reference }
      try { await send('/admin_payments')(body) } catch (e) {
        // 428 means it looks like a payment that is already there
        if (!(e instanceof ApiError && e.status === 428) || !window.confirm(`${e.message}\n\nAdd it again?`)) throw e
        await send('/admin_payments')({ ...body, sure: true })
      }
    },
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

  // For members who don't use the app: their own update, ready to send on WhatsApp
  const update = (s: AdminSlot) => {
    const lines = [`Hi ${s.name}, your ${g.name} update from Zeus Ajor.`, '']
    if (active) {
      lines.push(`Round ${g.currentRound} of ${g.slotsCount}: ${naira(s.paidThisRound)} of ${naira(g.roundDueKobo)} paid.`)
      if (s.owed) lines.push(`Left to pay: ${naira(s.owed)}${s.feeOwed ? `, with a ${naira(s.feeOwed)} late fee` : ''}.${cashOut && !cashOut.done ? ` Please pay by 6 PM on ${day(cashOut.date, true)}.` : ''}`)
      if (s.credit) lines.push(`Paid ahead: ${naira(s.credit)}.`)
    }
    lines.push(s.cashedOut ? 'You have cashed out.' : `Your slot is ${s.number}. Cash-out date: ${day(s.date, true)}.`)
    return `https://wa.me/${s.phone}?text=${encodeURIComponent(lines.join('\n'))}`
  }
  const tell = () => setAsk({
    title: 'Tell everyone about this ajor?', button: 'Send notification',
    text: `Pay ${naira(g.contributionKobo)} ${g.frequency}, collect ${naira(g.payoutKobo)} ${every(g)}. Every member gets an alert, and every phone with notifications on gets a message. It can’t be taken back.`,
    run: async () => {
      const { phones } = await api<{ phones: number }>(`${base}/announce`, 'POST')
      setTold(`Sent to ${phones} ${phones === 1 ? 'phone' : 'phones'}. Members will also see it in Alerts.`)
      await reload()
    },
  })
  const edit = () => setAsk({
    title: 'Edit this ajor', button: 'Save changes',
    text: g.status === 'filling' ? 'If the money, slots or dates change, everyone already in it is told.' : 'This ajor has started, so only its name can change.',
    fields: g.status === 'filling' ? ajorFields(g) : ajorFields(g).slice(0, 1),
    run: (v) => send(base, 'PUT')(ajorBody(v)),
  })
  const openSlots = slots.filter((s) => !s.userId).map((s) => s.number)
  const post = `${typeof window === 'undefined' ? '' : window.location.origin}/#join\n\n${naira(g.contributionKobo)} ${g.frequency} for ${naira(g.payoutKobo)} ${every(g)}\n\nNumber ${openSlots.join(', ')} available\n\nStarting ${day(g.startDate)}\n\nPick a number and ask to join`

  const link = 'min-h-[44px] px-1 font-bold underline underline-offset-4'
  return (
    <div className="flex flex-col gap-10">
      <header>
        <div className="flex items-start justify-between gap-4"><h1 className="text-3xl">{g.name}</h1><button className={`${link} -mt-1 flex-none`} onClick={edit}>Edit ajor</button></div>
        <p>{naira(g.contributionKobo)} {g.frequency}, {naira(g.payoutKobo)} {every(g)}, {g.slotsCount} slots. Zeus keeps {naira(g.marginKobo)} a round if everyone pays.</p>
      </header>

      {g.status === 'filling' && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-mist p-6">
          <div><p>{openSlots.length ? `Open slots: ${openSlots.join(', ')}. You can start when all are taken.` : 'Every slot is filled.'}</p>{(told || g.announcedAt) && <p className="text-[0.9375rem]" role="status">{told || `Everyone was last told ${moment(g.announcedAt!)}.`}</p>}</div>
          {!openSlots.length && <Button onClick={() => setAsk({ title: 'Start this ajor?', button: 'Start round 1', text: `Every member will owe ${naira(g.roundDueKobo)} for each slot, due by ${day(slots[0].date)}.`, run: send(`${base}/start`) })}>Start ajor</Button>}
          {openSlots.length > 0 && <div className="grid w-full grid-cols-2 items-start gap-3 sm:max-w-[420px]"><Button look="dark" className="px-2!" onClick={tell}>Tell everyone</Button><CopyButton text={post} label="Copy post" look="line" className="px-2!" /></div>}
        </section>
      )}

      {g.status === 'filling' && <AddPeople groupId={g.id} slots={g.slotsCount} done={() => Promise.all([reload(), members.reload()])} />}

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
            ? <div className="flex flex-col items-start gap-2"><Button onClick={() => setAsk({ title: g.currentRound === g.slotsCount ? 'Finish this ajor?' : `Start round ${g.currentRound + 1}?`, button: g.currentRound === g.slotsCount ? 'Finish' : 'Start round', text: 'Settle any debts first if you want to pause here.', run: send(`${base}/next-round`) })}>{g.currentRound === g.slotsCount ? 'Finish ajor' : 'Start next round'}</Button>
              {user?.role === 'super_admin' && <button className={link} onClick={() => setAsk({
                title: `Undo the cash-out for ${cashOut.name}?`, button: 'Undo cash-out',
                text: 'Only for a cash-out that was recorded by mistake. It takes back the record, not the money. Every member in this ajor is told.',
                fields: [{ name: 'reason', label: 'Reason', hint: `${cashOut.name} will see this.` }], run: send(`${base}/undo-cash-out`),
              })}>Undo cash-out</button>}</div>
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
        <div className="mb-2 flex items-baseline justify-between gap-4"><h2 className="text-2xl">Slots</h2>{people.length > 0 && <p className="font-bold">{signedUp} of {people.length} signed up</p>}</div>
        <ol>
          {slots.map((s) => (
            <li key={s.id} className={`grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 border-b border-[#b5dcc2] py-2.5 ${s.userId ? 'md:grid-cols-[2rem_1.2fr_1fr_27rem]' : ''}`}>
              <span className="text-xl font-extrabold">{s.number}</span>
              <span className="min-w-0"><strong className="block truncate font-extrabold">{s.name}</strong><span className="block text-[0.9375rem]">{s.cashedOut ? 'Cashed out' : day(s.date)}{s.date !== s.originalDate && !s.cashedOut && `, first set for ${day(s.originalDate)}`}{s.userId && !s.verified && ', not verified'}{s.noApp && ', no app'}</span>{person(s.userId) && !s.noApp && <span className={`mt-1 inline-block rounded-md px-2 text-[0.9375rem] font-bold ${person(s.userId)!.joined ? 'bg-go text-deep' : 'bg-[#ffe9b8] text-[#5c3b00]'}`}>{person(s.userId)!.joined ? 'Signed up' : 'Not signed up yet'}</span>}</span>
              {s.userId && (
                <span className={`text-right md:text-left ${s.oldDebt ? 'text-[#a3210f]' : ''}`}>
                  <strong className="block font-extrabold">{s.owed ? `${naira(s.owed)} to pay` : s.credit || active ? 'Paid' : ''}</strong>
                  {s.owed ? <>{!!s.oldDebt && <span className="block text-[0.9375rem]">{naira(s.oldDebt)} is old</span>}{!!s.feeOwed && <span className="block text-[0.9375rem]">{naira(s.feeOwed)} late fee</span>}</> : !!s.credit && <span className="block text-[0.9375rem]">{naira(s.credit)} ahead</span>}
                </span>
              )}
              {g.status !== 'completed' && (
                <span className={`flex flex-wrap items-center gap-x-3 ${s.userId ? 'col-span-full -mx-1 gap-x-2! text-[0.9375rem] md:col-span-1 md:mx-0 md:justify-end' : ''}`}>
                  {s.userId && <button className={link} onClick={() => pay(s)}>Add payment</button>}
                  {s.phone && <a className={`${link} inline-flex items-center`} href={update(s)} target="_blank" rel="noreferrer">WhatsApp</a>}
                  {active && <button className={link} onClick={() => fee(s)}>Fee</button>}
                  {!s.cashedOut && <><button className={link} onClick={() => date(s)}>Date</button><button className={link} onClick={() => assign(s)}>{s.userId ? 'Change' : 'Give out'}</button></>}
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-10 md:grid-cols-2">
        {data.roster && (
          <section className="flex flex-col gap-3">
            <h2 className="text-2xl">Roster for WhatsApp</h2>
            <pre className="rounded-2xl bg-mist p-4 font-sans text-[0.9375rem] leading-relaxed whitespace-pre-wrap">{data.roster}</pre>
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
                <span className="min-w-[180px] flex-1"><strong className="font-extrabold">{naira(p.amountKobo)}</strong> {p.name}<span className="block text-[0.9375rem]">{moment(p.at)}</span></span>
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
