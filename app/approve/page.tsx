import { redirect } from 'next/navigation'
import { accessPath } from '@/lib/booking-display'

export default async function ApprovePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams
  redirect(id ? accessPath(id) : '/access')
}
