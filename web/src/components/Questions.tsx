'use client'

import { useState } from 'react'

// Opening one answer closes the other, and both move
export default function Questions({ items }: { items: string[][] }) {
  const [open, setOpen] = useState(-1)
  return (
    <div className="border-t-2 border-[#b5dcc2]">
      {items.map(([question, answer], i) => {
        const on = open === i
        return (
          <div key={question} className="border-b-2 border-[#b5dcc2]">
            <h3>
              <button type="button" id={`q${i}`} aria-expanded={on} aria-controls={`a${i}`} onClick={() => setOpen(on ? -1 : i)} className="flex min-h-16 w-full items-center justify-between gap-4 py-4 text-left text-[1.3125rem] leading-snug font-extrabold">
                {question}
                <span aria-hidden="true" className={`grid size-9 flex-none place-items-center rounded-xl transition duration-300 ${on ? 'rotate-45 bg-forest text-white' : 'bg-go text-deep'}`}>
                  <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><path d="M12 4v16M4 12h16" /></svg>
                </span>
              </button>
            </h3>
            <div id={`a${i}`} role="region" aria-labelledby={`q${i}`} className="fold" data-open={on} inert={!on}><div><p className="pr-12 pb-5">{answer}</p></div></div>
          </div>
        )
      })}
    </div>
  )
}
