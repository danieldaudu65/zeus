import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Private from '@/components/Private'

export const metadata: Metadata = { title: 'My ajor' }

export default function MemberLayout({ children }: { children: ReactNode }) {
  return <Private>{children}</Private>
}
