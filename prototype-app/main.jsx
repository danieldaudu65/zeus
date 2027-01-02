import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import AdminLayout from '@/app/admin/layout'
import Today from '@/app/admin/page'
import Ajors from '@/app/admin/groups/page'
import Members from '@/app/admin/members/page'
import GuidePage from '@/app/guide/page'
import Messages from '@/app/admin/messages/page'
import GroupScreen from '@/components/GroupScreen'
import MemberLayout from '@/app/app/layout'
import MemberApp from '@/app/app/page'
import JoinPage from '@/app/join/page'
import SignIn from '@/app/sign-in/page'
import Site from '@/app/page'
import { moment } from '@/lib/format'
import { SessionProvider, useSession } from '@/lib/session'
import { goTo, usePathname } from 'next/navigation'
import { phone, reset, sample, signIn } from './server.js'

const pages = {
  '/': Site, '/join': JoinPage, '/guide': GuidePage, '/sign-in': SignIn, '/app': () => <MemberLayout><MemberApp /></MemberLayout>,
  '/admin': () => <AdminLayout><Today /></AdminLayout>, '/admin/groups': () => <AdminLayout><Ajors /></AdminLayout>,
  '/admin/members': () => <AdminLayout><Members /></AdminLayout>, '/admin/messages': () => <AdminLayout><Messages /></AdminLayout>, '/admin/groups/view': () => <AdminLayout><GroupScreen /></AdminLayout>,
}
const sides = [['site', 'Website', '/'], ['member', 'Member', '/app'], ['admin', 'Admin', '/admin']]

function Screen({ go }) {
  const { user } = useSession()
  const Page = pages[usePathname()] ?? Site
  const on = !user ? 'site' : user.role === 'member' ? 'member' : 'admin'
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[60] flex h-[56px] items-center justify-center gap-1.5 bg-white px-2 text-[15px] font-bold text-forest shadow-[0_2px_0_#b5dcc2]">
        {sides.map(([key, label, to]) => <button key={key} aria-pressed={on === key} onClick={() => go(key, to)} className={`min-h-11 rounded-xl px-3 ${on === key ? 'bg-forest text-white' : ''}`}>{label}</button>)}
        <span className="mx-1 text-[13px] leading-tight font-medium">Sample<br />data</span>
        <button onClick={() => { reset(); go('site', '/') }} className="min-h-11 px-1 underline underline-offset-4">Reset</button>
      </div>
      <Page />
    </>
  )
}

function App() {
  const [turn, setTurn] = useState(0)
  const [push, setPush] = useState(null)
  const [sheet, setSheet] = useState(null)
  useEffect(() => { phone.listen = (title, body) => setPush({ title, body, key: Math.random() }) }, [])
  useEffect(() => { if (!push) return; const t = setTimeout(() => setPush(null), 7000); return () => clearTimeout(t) }, [push])
  // Receipts and WhatsApp messages to sample members open here instead
  function links(e) {
    const href = e.target.closest?.('a')?.getAttribute('href') ?? ''
    const receipt = href.match(/^\/api\/member\/receipts\/(\w+)/), chat = href.match(/^https:\/\/wa\.me\/234800000\d+\?text=(.*)/)
    if (!receipt && !chat) return
    e.preventDefault()
    setSheet(receipt ? { receipt: sample(receipt[1]) } : { chat: decodeURIComponent(chat[1]) })
  }
  return (
    <div onClickCapture={links}>
      <SessionProvider key={turn}><Screen go={(key, to) => { signIn(key); goTo(to); setTurn((n) => n + 1) }} /></SessionProvider>
      {push && (
        <button key={push.key} onClick={() => setPush(null)} className="rise fixed inset-x-3 top-[66px] z-[70] mx-auto flex max-w-[440px] items-start gap-3 rounded-2xl bg-[#22272a] p-4 text-left text-[15px] leading-snug text-white shadow-2xl">
          <img src={window.__pictures['/icon.svg']} width={36} height={36} alt="" />
          <span><strong className="block">{push.title}</strong>{push.body}<span className="mt-1 block text-[13px] opacity-75">This is how it looks on members’ phones</span></span>
        </button>
      )}
      {sheet && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-deep/75 p-5" onClick={() => setSheet(null)}>
          <section role="dialog" aria-modal="true" className="flex w-full max-w-[380px] flex-col gap-3 rounded-3xl bg-white p-6 text-forest">
            <h2 className="text-xl">{sheet.chat ? 'WhatsApp opens with this message' : 'Sample receipt'}</h2>
            {sheet.chat ? <p className="whitespace-pre-line">{sheet.chat}</p> : <><p className="text-4xl font-black">{sheet.receipt.amount}</p><p>From {sheet.receipt.name}<br />{moment(sheet.receipt.at)}{sheet.receipt.reference && <><br />Ref: {sheet.receipt.reference}</>}</p><p className="text-[15px]">In the real app this is the photo or PDF the member uploaded.</p></>}
            <button className="key key-dark px-5" onClick={() => setSheet(null)}>Close</button>
          </section>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
