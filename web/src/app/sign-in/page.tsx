'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { api, messageOf } from '@/lib/api'
import { Button, Field, Logo, Notice } from '@/components/ui'
import InstallGate from '@/components/InstallGate'
import { homeFor } from '@/components/RoleSwitch'
import { useSession } from '@/lib/session'
import type { User } from '@/lib/types'

export default function SignInPage() {
  return <InstallGate><SignIn /></InstallGate>
}

function SignIn() {
  const { user, setUser } = useSession()
  const [first, setFirst] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  useEffect(() => { if (user) router.replace(homeFor(user)) }, [user, router])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (first && v.pin !== v.again) return setError('The two PINs are not the same.')
    setBusy(true)
    setError('')
    try {
      setUser((await api<{ user: User }>(first ? '/auth/setup' : '/auth/login', 'POST', v)).user)
    } catch (err) { setError(messageOf(err)); setBusy(false) }
  }

  const pin = { type: 'password', inputMode: 'numeric', maxLength: 6 } as const
  return (
    <main className="flex min-h-dvh flex-col items-center bg-deep px-5 py-10 text-white">
      <Link href="/" className="drop mb-10"><Logo size={40} /></Link>
      <form key={String(first)} onSubmit={submit} className="rise solid solid-white flex w-full max-w-[420px] flex-col gap-5 bg-white p-7 text-forest">
        <h1 className="text-3xl">{first ? 'Set your PIN' : 'Sign in'}</h1>
        {first && <p>Use the 8-digit code an admin sent you on WhatsApp.</p>}
        <Field name="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" />
        {first && <Field name="code" label="Code from admin" inputMode="numeric" maxLength={8} autoComplete="one-time-code" />}
        <Field name="pin" label={first ? 'New 6-digit PIN' : '6-digit PIN'} autoComplete={first ? 'new-password' : 'current-password'} {...pin} />
        {first && <Field name="again" label="New PIN again" autoComplete="new-password" {...pin} />}
        <Notice>{error}</Notice>
        <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : first ? 'Save PIN and enter' : 'Sign in'}</Button>
        <button type="button" onClick={() => { setFirst(!first); setError('') }} className="min-h-[44px] font-bold underline underline-offset-4">
          {first ? 'I already have a PIN' : 'First time here, or forgot your PIN?'}
        </button>
      </form>
      <p className="rise mt-7 text-center text-lg">Not a member yet? <Link href="/join" className="inline-block py-2 font-extrabold underline underline-offset-4">Join an ajor</Link></p>
    </main>
  )
}
