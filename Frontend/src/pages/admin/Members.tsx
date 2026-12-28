import { useState } from 'react'
import { api, useLoad } from '../../api'
import { AskWindow, Button, CopyButton, Loading } from '../../components/ui'
import type { Ask } from '../../components/ui'
import { useSession } from '../../session'
import type { Member } from '../../types'

export default function Members() {
  const { user } = useSession()
  const { data, error, reload } = useLoad<{ members: Member[] }>('/admin_members')
  const [ask, setAsk] = useState<Ask | null>(null)
  const [invite, setInvite] = useState<{ name: string; code: string } | null>(null)
  if (!data) return <Loading error={error} retry={reload} />
  const isSuper = user?.role === 'super_admin'
  const message = invite && `Hi ${invite.name}, your Zeus Ajor account is ready.\n\nOpen ${window.location.origin}/sign-in and choose "First time here".\nYour code: ${invite.code}\n\nIt works once, for 3 days. Don't share it.`
  const link = 'min-h-11 px-1 font-bold underline underline-offset-4'

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Members</h1>
        <Button onClick={() => setAsk({
          title: 'Add a member', button: 'Add member',
          fields: [
            { name: 'name', label: 'Name', hint: 'Other members in the same ajor will see this.', maxLength: 60 },
            { name: 'phone', label: 'WhatsApp number', type: 'tel', inputMode: 'tel' },
            ...(isSuper ? [{ name: 'role', label: 'Role', options: [{ value: 'member', label: 'Member' }, { value: 'admin', label: 'Admin' }] }] : []),
          ],
          run: async (v) => {
            const made = await api<{ member: Member; code: string }>('/admin_members', 'POST', v)
            setInvite({ name: made.member.name, code: made.code })
            await reload()
          },
        })}>Add member</Button>
      </div>
      {invite && message && (
        <section className="mb-6 flex flex-col items-start gap-3 rounded-3xl bg-mist p-6">
          <h2 className="text-xl">Send this to {invite.name} on WhatsApp</h2>
          <p className="whitespace-pre-line">{message}</p>
          <div className="flex flex-wrap gap-3"><CopyButton text={message} label="Copy message" look="navy" /><Button look="line" onClick={() => setInvite(null)}>Done</Button></div>
        </section>
      )}
      <ul>
        {data.members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-5 border-b border-[#c5cced] py-3">
            <span className="min-w-[200px] flex-1"><strong className="font-extrabold">{m.name}</strong>{m.role !== 'member' && ', admin'}<span className="block text-[15px]">+{m.phone}{!m.joined && ', has not signed in yet'}</span></span>
            <span className="text-[15px]">{m.verified ? 'Verified' : 'Not verified'}</span>
            {(m.role === 'member' || isSuper) && (
              <>
                <button className={link} onClick={() => setAsk({
                  title: m.verified ? `Remove ${m.name}'s verification?` : `Mark ${m.name} as verified?`, button: 'Yes, save',
                  text: m.verified ? 'They will not be able to cash out until verified again.' : 'Do this after the call, ID and guarantor checks. Zeus stores only that they are verified, not their documents.',
                  run: async () => { await api(`/admin_members/${m.id}/verify`, 'POST', { verified: !m.verified }); await reload() },
                })}>{m.verified ? 'Undo' : 'Verify'}</button>
                <button className={link} onClick={() => setAsk({
                  title: `New code for ${m.name}?`, button: 'Make code', text: 'Use this for a forgotten PIN. Send it only to the number on this account.',
                  run: async () => setInvite({ name: m.name, code: (await api<{ code: string }>(`/admin_members/${m.id}/code`, 'POST')).code }),
                })}>New code</button>
              </>
            )}
          </li>
        ))}
      </ul>
      {ask && <AskWindow ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}
