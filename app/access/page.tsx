'use client'

import { ArrowLeft, ArrowRight, Clock3, Fingerprint, LockKeyholeOpen, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { AudioToggle, Brand, useSoundFX } from '@/components/spatial-ui'
import { Countdown, ScanPulse, SuccessPass, useClock } from '@/components/booking-pass'
import { asEuro, bookedTotal, bookingKey, bookingTiming, finalTotal, readBooking, updateBooking, type Booking } from '@/lib/booking-display'

export default function AccessPage() {
  const [request, setRequest] = useState<{ id: string | null; unlock: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [entry, setEntry] = useState('')
  const [actionError, setActionError] = useState('')
  const { play } = useSoundFX()
  const { data: booking, error, mutate } = useSWR(request?.id ? bookingKey(request.id) : null, readBooking<Booking>, { refreshInterval: 1200, dedupingInterval: 850 })
  const now = useClock(booking?.status === 'confirmed')
  useEffect(() => { const params = new URLSearchParams(window.location.search); setRequest({ id: params.get('id'), unlock: ['unlock', 'close'].includes(params.get('action') ?? '') }) }, [])
  const act = async (action: 'approve' | 'unlock' | 'close') => {
    if (!request?.id || busy) return
    setBusy(true); setActionError(''); play('scan')
    try {
      const next = await updateBooking({ action, id: request.id })
      if (booking) await mutate({ ...booking, ...next }, { revalidate: false })
      void mutate()
      setConfirmCancel(false)
      play(action === 'unlock' ? 'complete' : action === 'approve' ? 'unlock' : 'select')
    } catch (failure) { setActionError(failure instanceof Error ? failure.message : 'Try again.') }
    finally { setBusy(false) }
  }
  const timing = booking ? bookingTiming(booking, now) : null
  const overtime = booking?.status === 'closed' ? (booking.overtimeFeeCents ?? 0) / 100 : Math.ceil((timing?.overtime ?? 0) / 3600) * 2
  const activate = Boolean(booking && !request?.unlock && booking.status === 'pending')
  const canUnlock = Boolean(booking && request?.unlock && booking.status === 'confirmed')
  const isClosed = booking?.status === 'closed'
  const settled = isClosed && booking?.confirmedAt
  return <main className="access-shell">
    <header className="access-header wrap"><Brand /><AudioToggle /></header>
    <div className="access-main">
      <Link href="/#manage-bookings" className="back-link"><ArrowLeft size={16} /> Back to bookings</Link>
      <section className="access-frame">
        <p className="eyebrow telemetry"><span className="status-dot" />{request?.unlock ? 'UNLOCK VERIFICATION' : 'LIVE LOCKER ACCESS'}</p>
        <h1>{booking?.location ?? 'Open your pass.'}</h1>
        {booking ? <>
          {isClosed ? <SuccessPass state={settled ? 'settled' : 'cancelled'} booking={booking} /> : booking.status === 'confirmed' && !request?.unlock ? <SuccessPass state="approved" booking={booking} /> : <p className="muted">{request?.unlock ? 'Review the bill below before closing your booking.' : 'Confirm your reservation when you reach the locker.'}</p>}
          <div className="access-details"><div className="access-details-head"><Fingerprint size={22} /><span className="telemetry">MOVEIT PASS / {booking.id}</span>{!isClosed && <Countdown booking={booking} />}</div>
            <dl><div><dt>Locker</dt><dd>{booking.lockerSize}</dd></div><div><dt>Reserved time</dt><dd>{booking.hours}h</dd></div>{!isClosed && <div><dt>Access code</dt><dd className="font-mono">{booking.accessCode}</dd></div>}<div><dt>Booked amount</dt><dd>{asEuro(bookedTotal(booking))}</dd></div>{(canUnlock || settled) && <><div><dt>Overtime fee</dt><dd>{asEuro(overtime)}</dd></div><div className="access-total"><dt>{settled ? 'Final amount due' : 'Estimated amount due'}</dt><dd>{asEuro(settled ? finalTotal(booking) : bookedTotal(booking) + overtime)}</dd></div></>}</dl>
          </div>
          {busy && <ScanPulse label={canUnlock ? 'Finalizing your booking' : confirmCancel ? 'Cancelling reservation' : 'Verifying token'} />}
          {actionError && <p className="form-error" role="alert">{actionError}</p>}
          {canUnlock && <button type="button" className="action action-primary" disabled={busy} onClick={() => void act('unlock')}><LockKeyholeOpen size={18} /> Unlock locker and settle bill</button>}
          {request?.unlock && booking.status === 'pending' && <p className="muted">Confirm your reservation using the original access link before unlocking.</p>}
          {activate && !confirmCancel && <><button type="button" className="action action-primary" disabled={busy} onClick={() => void act('approve')}>Approve and confirm <ShieldCheck size={18} /></button><button type="button" className="action action-secondary" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel booking</button></>}
          {activate && confirmCancel && <div className="cancel-box"><strong>Cancel this reservation?</strong><p className="muted">The pass will no longer work. You can book another locker anytime.</p><div className="pass-actions"><button type="button" className="action action-secondary" disabled={busy} onClick={() => setConfirmCancel(false)}>Keep reservation</button><button type="button" className="action action-danger" disabled={busy} onClick={() => void act('close')}>Confirm cancellation</button></div></div>}
          {(isClosed || (booking.status === 'confirmed' && !request?.unlock)) && <Link className="action action-primary" href="/">Return home <ArrowRight size={18} /></Link>}
        </> : error ? <p className="form-error" role="alert">{error.message}</p> : request && !request.id ? <form className="access-lookup" onSubmit={(event) => { event.preventDefault(); const id = entry.trim(); if (id) window.location.assign(`/access?id=${encodeURIComponent(id)}`) }}><p className="muted">Scan your MoveIt pass or enter the booking ID shown beneath the QR code.</p><label>Booking ID<input name="booking-id" value={entry} onChange={(event) => setEntry(event.target.value)} required /></label><button className="action action-primary" type="submit">Open booking <ArrowRight size={18} /></button></form> : <ScanPulse label="Loading your locker access" />}
      </section>
      <p className="access-note telemetry"><Clock3 size={15} /> MoveIt / Nantes locker network</p>
    </div>
  </main>
}
