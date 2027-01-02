'use client'

import { useState } from 'react'
import { api, useLoad } from '@/lib/api'
import { AskWindow, Button, InviteCard, Loading } from '@/components/ui'
import type { Ask, Invite } from '@/components/ui'
import { useSession } from '@/lib/session'
import type { Member } from '@/lib/types'

type Show = 'all' | 'joined' | 'waiting' | 'noapp'
const groupOf = (m: Member): Show => (m.joined ? 'joined' : m.noApp ? 'noapp' : 'waiting')

export default function Members() {
  const { user } = useSession()
  const { data, error, reload } = useLoad<{ members: Member[] }>('/admin_members')
  const [ask, setAsk] = useState<Ask | null>(null)
  const [show, setShow] = useState<Show>('all')
  const [invite, setInvite] = useState<Invite | null>(null)
  if (!data) return <Loading error={error} retry={reload} />
  const isSuper = user?.role === 'super_admin'
  const link = 'min-h-[44px] px-1 font-bold underline underline-offset-4'

  const count = (s: Show) => data.members.filter((m) => s === 'all' || groupOf(m) === s).length
  const tabs = ([['all', 'All'], ['joined', 'Signed up'], ['waiting', 'Not yet'], ['noapp', 'No app']] as const).filter(([s]) => s !== 'noapp' || count(s))
  const shown = data.members.filter((m) => show === 'all' || groupOf(m) === show)

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Members</h1>
        <Button onClick={() => setAsk({
          title: 'Add a member', button: 'Add member',
          fields: [
            { name: 'name', label: 'Name', hint: 'Other members in the same ajor will see this.', maxLength: 60 },
            { name: 'phone', label: 'WhatsApp number', type: 'tel', inputMode: 'tel' },
            { name: 'app', label: 'Will they use the app?', options: [{ value: 'yes', label: 'Yes, make a sign-in code' }, { value: 'no', label: 'No, we will add their payments' }], hint: 'You can make a code for them later.' },
            ...(isSuper ? [{ name: 'role', label: 'Role', options: [{ value: 'member', label: 'Member' }, { value: 'admin', label: 'Admin' }] }] : []),
          ],
          run: async (v) => {
            const made = await api<{ member: Member; code: string | null }>('/admin_members', 'POST', v)
            if (made.code) setInvite({ name: made.member.name, phone: made.member.phone, code: made.code })
            await reload()
          },
        })}>Add member</Button>
      </div>
      {invite && <div className="mb-6"><InviteCard invite={invite} close={() => setInvite(null)} /></div>}
      <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {tabs.map(([s, label]) => <button key={s} aria-pressed={show === s} onClick={() => setShow(s)} className={`min-h-[44px] flex-none rounded-xl px-4 font-bold ${show === s ? 'bg-forest text-white' : 'bg-mist'}`}>{label} {count(s)}</button>)}
      </div>
      {!shown.length && <p className="py-6">{show === 'waiting' ? 'Everyone has signed up.' : 'Nobody here yet.'}</p>}
      <ul>
        {shown.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-4 border-b border-[#b5dcc2] py-3">
            <span className="min-w-[200px] flex-1"><strong className="font-extrabold">{m.name}</strong>{m.role !== 'member' && ', admin'}<span className="block text-[0.9375rem]">+{m.phone}</span><span className="block text-[0.9375rem]">{m.verified ? 'Verified' : 'Not verified'}{m.joined && (m.alerts ? ', gets notifications' : ', notifications off')}{m.noApp && ', add their payments for them'}</span></span>
            <span className={`rounded-lg px-2.5 py-1 text-[0.9375rem] font-bold ${m.joined ? 'bg-go text-deep' : m.noApp ? 'bg-mist' : 'bg-[#ffe9b8] text-[#5c3b00]'}`}>{m.joined ? 'Signed up' : m.noApp ? 'No app' : 'Not yet'}</span>
            {(m.role === 'member' || isSuper) && (
              <div className="-mx-1 flex w-full flex-wrap gap-x-4 sm:w-auto">
                <button className={link} onClick={() => setAsk({
                  title: m.verified ? `Remove ${m.name}'s verification?` : `Mark ${m.name} as verified?`, button: 'Yes, save',
                  text: m.verified ? 'They will not be able to cash out until verified again.' : 'Do this after the call, ID and guarantor checks. Zeus stores only that they are verified, not their documents.',
                  run: async () => { await api(`/admin_members/${m.id}/verify`, 'POST', { verified: !m.verified }); await reload() },
                })}>{m.verified ? 'Unverify' : 'Verify'}</button>
                <button className={link} onClick={() => setAsk({
                  title: `New code for ${m.name}?`, button: 'Make code', text: 'Use this for a forgotten PIN, or for someone who now wants the app. Send it only to the number on this account.',
                  run: async () => { const made = await api<{ code: string; slots?: string[] }>(`/admin_members/${m.id}/code`, 'POST'); setInvite({ name: m.name, phone: m.phone, ...made }) },
                })}>{m.joined || m.noApp ? 'New code' : 'Send code'}</button>
                {m.role !== 'super_admin' && m.id !== user?.id && <button className={link} onClick={() => setAsk({
                  title: `Remove ${m.name}?`, button: 'Remove member',
                  text: 'They are signed out and can no longer use Zeus. Their past payments stay on record. You can add the same number again later.',
                  run: async () => { await api(`/admin_members/${m.id}/remove`, 'POST'); await reload() },
                })}>Remove</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {ask && <AskWindow ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}
