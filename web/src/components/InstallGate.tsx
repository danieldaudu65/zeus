'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { continueInBrowser, promptInstall, rightBrowser, useInstall } from '@/lib/install'
import { PushAsk } from './PushAsk'
import Splash from './Splash'
import { Button, CopyButton } from './ui'

const ShareIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="-mt-1 inline" role="img" aria-label="Share"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
)
const Steps = ({ list }: { list: ReactNode[] }) => (
  <ol className="cascade flex flex-col gap-4">
    {list.map((step, i) => <li key={i} className="flex items-start gap-3.5"><span className="grid size-9 flex-none place-items-center rounded-xl bg-go font-extrabold text-deep">{i + 1}</span><span className="pt-1">{step}</span></li>)}
  </ol>
)

// For iPhone Chrome and apps such as Instagram: one tap opens this page where Zeus can be installed
function OpenRight() {
  const { name, href } = rightBrowser()
  const [tapped, setTapped] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <p>Zeus installs from <b>{name}</b>. Tap the button, then follow the steps there.</p>
      <a href={href} onClick={() => setTimeout(() => setTapped(true), 1500)} className="key flex w-full items-center justify-center text-xl">Open in {name}</a>
      {tapped && <p role="status">Nothing opened? Copy the link, open {name} and paste it there.</p>}
      <CopyButton text={window.location.href} label="Copy the link" look="line" />
    </div>
  )
}

// Android when Chrome hasn't offered to install. That is usually a weak network, so let them try again,
// and after a little while let them carry on in Chrome. Nobody should be locked out.
function AndroidSteps() {
  const [late, setLate] = useState(false)
  useEffect(() => { const t = setTimeout(() => setLate(true), 6000); return () => clearTimeout(t) }, [])
  return (
    <div className="flex flex-col gap-5">
      <Steps list={[<>Open this page in <b>Chrome</b>.</>, <>Tap the <b>⋮</b> menu at the top right.</>, <>Scroll down and tap <b>Add to Home screen</b> or <b>Install and create shortcut</b>.</>, <>Tap <b>Install</b>, then open Zeus Ajor from your home screen.</>]} />
      {late && (
        <div className="rise flex flex-col gap-3 border-t-2 border-mist pt-5">
          <p><b>Does it say it can&apos;t be installed?</b> Your network may be weak. Try again first.</p>
          <Button onClick={() => window.location.reload()}>Try again</Button>
          <Button look="line" onClick={continueInBrowser}>Use Zeus in Chrome</Button>
        </div>
      )}
    </div>
  )
}

// On phones, members sign in only from the installed app. Asking for a slot needs no app. Laptops use the browser.
export default function InstallGate({ children }: { children: ReactNode }) {
  const { ready, need, canPrompt, justInstalled, where } = useInstall()
  const [busy, setBusy] = useState(false)
  if (!ready) return <Splash />
  if (!need) return <>{children}<PushAsk /></>

  return (
    <main className="app flex min-h-dvh flex-col items-center overflow-hidden bg-deep px-5 pt-[calc(28px+env(safe-area-inset-top))] pb-[calc(28px+env(safe-area-inset-bottom))] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="drop"><img src="/3d/tile.webp" alt="" className="bob w-60" /></span>
      <h1 className="rise mt-5 text-center text-[2.375rem] leading-none font-black"><span className="block">{justInstalled ? 'Zeus is on your phone' : 'Install Zeus Ajor'}</span></h1>
      <p className="mt-3 max-w-[24em] text-center text-soft">{justInstalled ? 'Close this page and open Zeus Ajor from your home screen.' : 'You sign in and pay in the app. It is free and installs from this page.'}</p>
      {!justInstalled && (
        <section className="solid solid-white mt-7 w-full max-w-[420px] bg-white p-6 text-lg leading-snug text-forest">
          {where === 'inapp' || where === 'iosother' ? (
            <OpenRight />
          ) : where === 'ios' ? (
            <Steps list={[<>Tap <b>Share</b> <ShareIcon />. You may need to tap <b>…</b> first.</>, <>Scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>.</>, 'Open Zeus Ajor from your home screen.']} />
          ) : canPrompt ? (
            <Button className="w-full text-xl" disabled={busy} onClick={async () => { setBusy(true); try { await promptInstall() } finally { setBusy(false) } }}>{busy ? 'Waiting…' : 'Install the app'}</Button>
          ) : (
            <AndroidSteps />
          )}
        </section>
      )}
      {!justInstalled && <p className="mt-7 max-w-[24em] text-center">Already have Zeus on this phone? Open it from your home screen.</p>}
      <Link href="/" className="mt-5 py-3 font-bold underline underline-offset-4">Back to the website</Link>
    </main>
  )
}
