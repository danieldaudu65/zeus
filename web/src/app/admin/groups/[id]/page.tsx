import { Suspense } from 'react'
import GroupScreen from '@/components/GroupScreen'

// The website is plain files, so one page shows every ajor: /admin/groups/view/?id=...
export const dynamicParams = false
export const generateStaticParams = () => [{ id: 'view' }]

export default function Page() {
  return <Suspense><GroupScreen /></Suspense>
}
