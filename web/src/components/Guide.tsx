'use client'

import { useState } from 'react'
import { faces } from '@/lib/faces'
import { Shape } from './Avatar'

type Place = 'pay' | 'join' | 'rank' | 'alerts' | 'profile' | 'slots'
type Topic = { icon: string; title: string; steps: string[]; note?: string; open?: [Place, string] }

const topics: Topic[] = [
  { icon: 'star', title: 'How an ajor works', steps: ['Everyone pays the same amount.', 'In each round, one person collects the full payout.', 'Your slot number decides your turn. Slot 1 collects first.', 'You keep paying until every slot has collected.'], open: ['slots', 'See my ajor'] },
  { icon: 'zap', title: 'Pay and send your receipt', steps: ['Open Pay. It is the wallet at the bottom.', 'Copy the account number and send the money from your bank app. Check the receiver’s name first.', 'Come back and tap “I have paid”.', 'Add the receipt and send it.', 'An admin finds the money in the bank, then confirms it. You get a notification.'], note: 'Pay by 6 PM on the day the round closes. A late payment can have a ₦1,000 fee.', open: ['pay', 'Open Pay'] },
  { icon: 'coins', title: 'Collect your cash-out', steps: ['Home shows your next cash-out and how many days are left.', 'Get verified early: ID details, a guarantor and a short call with an admin.', 'On your day, an admin sends the money and you get a notification.'], note: 'Anything you still owe is taken out of your cash-out.' },
  { icon: 'car', title: 'Join another ajor', steps: ['Tap the green + at the bottom.', 'Pick an ajor and tap a free slot.', 'Send your request. An admin will answer.'], note: 'New members start from slot 7. Finish an ajor without issues to ask for earlier slots. You don’t need a new code.', open: ['join', 'See open ajors'] },
  { icon: 'crown', title: 'Points, rank and badges', steps: ['A round paid on time is 10 points. They build up as you pay, even before the ajor starts.', 'Finish a day early for 3 more points.', 'Pay on time again and again for streak points.', 'Points from all your ajors add up on one leaderboard.'], note: 'Paying a bigger amount never earns more. Being on time does.', open: ['rank', 'See the leaderboard'] },
  { icon: 'cat', title: 'Your profile and icon', steps: ['Tap your icon at the top of the app.', 'See what you have paid and collected, and your badges.', 'Tap “Change icon” and pick one. Badges unlock special icons.'], note: 'Other members see your name and icon on the leaderboard. Only you and the admins can see what you paid.', open: ['profile', 'Open my profile'] },
  { icon: 'sun', title: 'Turn on notifications', steps: ['On iPhone, install Zeus on your home screen first. On Android, Chrome is enough.', 'Open Alerts, the bell at the top, and tap “Turn on”.', 'Tap “Allow” when your phone asks.'], note: 'You will get payment reminders, confirmations, your cash-out and news from the admins.', open: ['alerts', 'Open Alerts'] },
  { icon: 'shield', title: 'New phone or forgot your PIN', steps: ['New phone: open Zeus and sign in with your phone number and PIN. Everything is still there.', 'Forgot your PIN: ask an admin for a new code.', 'On the sign-in page, tap “First time here, or forgot your PIN?” and use the code.'], note: 'Never share your PIN or your code. An admin will never ask for your PIN.' },
]

// How to use Zeus. Inside the app each topic can open the right screen. On the website it is only for reading.
export default function Guide({ go, light }: { go?: (tab: Place) => void; light?: boolean }) {
  const [open, setOpen] = useState(0)
  return (
    <div className="flex flex-col gap-3.5">
      {topics.map((t, i) => {
        const on = open === i, face = faces[t.icon]
        return (
          <section key={t.title} className={light ? 'rounded-3xl bg-mist' : 'solid bg-panel'}>
            <h2>
              <button type="button" aria-expanded={on} aria-controls={`guide${i}`} onClick={() => setOpen(on ? -1 : i)} className="flex min-h-[68px] w-full items-center gap-3.5 px-4 py-3 text-left text-lg leading-snug font-extrabold">
                <span aria-hidden="true" className="grid size-11 flex-none place-items-center rounded-2xl" style={{ background: face.back, color: face.ink }}><Shape shape={face.shape} size={25} /></span>
                <span className="flex-1">{t.title}</span>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`flex-none transition-transform duration-300 ${on ? 'rotate-180' : ''}`}><path d="M5 9l7 7 7-7" /></svg>
              </button>
            </h2>
            <div id={`guide${i}`} className="fold" data-open={on} inert={!on}>
              <div>
                <div className="flex flex-col gap-3 px-4 pt-1 pb-5">
                  <ol className="flex flex-col gap-2.5">
                    {t.steps.map((s, n) => <li key={s} className="flex gap-3"><b className={`grid size-6 flex-none place-items-center rounded-lg text-[0.9375rem] ${light ? 'bg-forest text-white' : 'bg-go text-deep'}`}>{n + 1}</b><span className="flex-1">{s}</span></li>)}
                  </ol>
                  {t.note && <p className={`rounded-xl px-3.5 py-2.5 text-[0.9375rem] ${light ? 'bg-white' : 'bg-forest text-soft'}`}>{t.note}</p>}
                  {go && t.open && <button type="button" onClick={() => go(t.open![0])} className="min-h-[44px] self-start font-bold underline underline-offset-4">{t.open[1]}</button>}
                </div>
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
