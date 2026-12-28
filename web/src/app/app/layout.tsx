import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import InstallGate from '@/components/InstallGate'
import Private from '@/components/Private'

export const metadata: Metadata = { title: 'My ajor' }

export default function MemberLayout({ children }: { children: ReactNode }) {
  return <InstallGate><Private>{children}</Private></InstallGate>
}
