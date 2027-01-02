'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api, messageOf, useLoad } from '@/lib/api'
import { Button, CopyButton, Field, Notice } from '@/components/ui'
import { fromLagos, lagosNow, moment, naira } from '@/lib/format'
import type { HistoryItem, Home, MemberGroup } from '@/lib/types'

const kinds: Record<string, string> = { payout: 'Cash-out', fee: 'Late fee', fee_waived: 'Late fee removed', deduction: 'Taken from cash-out', payout_undone: 'Cash-out removed', deduction_undone: 'Put back after a mistake' }
const states: Record<string, [string, string]> = {
  submitted: ['Waiting', 'text-white'], confirmed: ['Confirmed', 'text-lite'], rejected: ['Not confirmed', 'text-[#ffb3a8]'], reversed: ['Reversed', 'text-[#ffb3a8]'],
}

export default function Pay({ g, account, done }: { g: MemberGroup; account: Home['account']; done: () => Promise<unknown> }) {
  const history = useLoad<{ items: HistoryItem[] }>('/member/history')
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(g.mySlots.map((s) => [s.id, s.owed ? String(s.owed / 100) : ''])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [open, setOpen] = useState(false)
  const [openedAt, setOpenedAt] = useState(lagosNow) // people come back from their bank app, so the time starts from then
  const receipt = useRef<HTMLDivElement>(null)
  function toggle() {
    if (!open) { setOpenedAt(lagosNow()); setTimeout(() => receipt.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 320) }
    setOpen(!open)
  }
  const parts = g.mySlots.map((s) => ({ slot: s.id, amount: Number(amounts[s.id]) || 0 })).filter((p) => p.amount > 0)
  const totalKobo = parts.reduce((s, p) => s + Math.round(p.amount * 100), 0)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!totalKobo) return setError('Enter how much you sent.')
    const form = new FormData(e.currentTarget)
    form.set('group', g.id)
    form.set('amount', String(totalKobo / 100))
    form.set('split', JSON.stringify(parts))
    form.set('transferredAt', fromLagos(String(form.get('time'))))
    setBusy(true)
    setError('')
    try {
      await api('/member/payments', 'POST', form)
      setSent(true); setOpen(false)
      await Promise.all([history.reload(), done()])
    } catch (err) { setError(messageOf(err)) }
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-5">
      {sent ? (
        <section className="solid flex flex-col gap-3 bg-panel p-6 text-center">
          <span className="coin-spin" aria-hidden="true" />
          <h1 className="text-3xl">Checking your payment</h1>
          <p>An admin will find it in the bank and confirm it. You can close the app, and you'll see it in Alerts.</p>
          <Button look="line" onClick={() => setSent(false)}>Send another receipt</Button>
        </section>
      ) : (
        <>
          <h1 className="text-3xl">Pay for {g.name}</h1>
          <section className="flex flex-col gap-3 rounded-3xl bg-white p-6 text-forest">
            <p>Transfer {totalKobo ? <strong className="font-extrabold">{naira(totalKobo)}</strong> : 'your payment'} to</p>
            {account.number ? (
              <>
                <p><span className="block text-3xl font-extrabold tracking-tight">{account.number}</span>{account.bank}, {account.name}</p>
                <CopyButton text={account.number} label="Copy account number" look="dark" />
              </>
            ) : <p className="font-bold">Ask an admin for the account number.</p>}
          </section>
          <div ref={receipt} className="scroll-mt-2 overflow-hidden rounded-3xl bg-white text-forest">
            <button type="button" aria-expanded={open} aria-controls="receipt-form" onClick={toggle} className="flex min-h-[72px] w-full items-center justify-between gap-4 px-6 py-4 text-left">
              <span><strong className="block text-xl leading-tight font-extrabold">I have paid</strong>Send your receipt</span>
              <span aria-hidden="true" className={`grid size-10 flex-none place-items-center rounded-xl transition duration-300 ${open ? 'rotate-180 bg-forest text-white' : 'bg-go text-deep'}`}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 9 7 7 7-7" /></svg>
              </span>
            </button>
            <div id="receipt-form" className="fold" data-open={open} inert={!open}><div>
              <form onSubmit={submit} className="flex flex-col gap-4 px-6 pt-1 pb-6">
                {g.mySlots.map((s) => (
                  <label key={s.id} className="block text-base font-bold">{g.mySlots.length > 1 ? `Amount for slot ${s.number} (₦)` : 'Amount sent (₦)'}
                    <input type="number" min="0" step="0.01" inputMode="decimal" value={amounts[s.id]} onChange={(e) => setAmounts({ ...amounts, [s.id]: e.target.value })} className="mt-1.5 block h-13 w-full rounded-xl border-2 border-[#6fa583] px-4 text-[1.0625rem]" />
                  </label>
                ))}
                <Field key={openedAt} name="time" label="When did you send it?" type="datetime-local" value={lagosNow()} />
                <Field name="reference" label="Transfer reference" optional maxLength={80} />
                <label className="block text-base font-bold">Receipt (photo or PDF)
                  <input name="receipt" type="file" accept="image/*,application/pdf" required className="mt-1.5 block w-full rounded-xl border-2 border-dashed border-[#6fa583] p-3 font-medium file:mr-3 file:rounded-lg file:border-0 file:bg-mist file:px-3 file:py-2 file:font-bold file:text-forest" />
                </label>
                <Notice>{error}</Notice>
                <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send receipt'}</Button>
              </form>
            </div></div>
          </div>
        </>
      )}
      <section>
        <h2 className="mb-1 text-lg">History</h2>
        {history.error && <Notice>{history.error}</Notice>}
        {history.data && !history.data.items.length && <p className="text-soft">Your payments will show here.</p>}
        <ul>
          {history.data?.items.map((h) => (
            <li key={h.id} className="flex justify-between gap-3 border-b border-line py-3">
              <span><strong className="block">{naira(h.amountKobo)}</strong><span className="text-[13px] text-soft">{moment(h.at)}, {h.group}</span>{h.reason && <span className="block text-[13px]">{h.reason}</span>}</span>
              <span className={`text-right font-bold ${h.status ? states[h.status][1] : ''}`}>{h.status ? states[h.status][0] : kinds[h.kind]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
