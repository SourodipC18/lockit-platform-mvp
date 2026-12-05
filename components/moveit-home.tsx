'use client'

import { ArrowUpRight, QrCode, ScanLine, Ticket } from 'lucide-react'
import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { accessPath, asEuro, bookedTotal, bookingKey, finalTotal, readBooking, type Booking, type LockerLocation } from '@/lib/booking-display'
import { BookingDock } from './booking-dock'
import { Countdown, DemoScan, HolographicPass, PassDialog, ScanPulse, SuccessPass } from './booking-pass'
import { FooterSections, LockerNetwork } from './locker-network'
import { SpatialHero } from './spatial-hero'
import { SpatialEffects, useSoundFX } from './spatial-ui'

type ActivePass = { booking: Booking; unlock: boolean }

export function MoveItHome() {
  const [selected, setSelected] = useState<LockerLocation | null>(null)
  const [pass, setPass] = useState<ActivePass | null>(null)
  const [origin, setOrigin] = useState('')
  const { play } = useSoundFX()
  const { data: recent, error: listError, isLoading, mutate } = useSWR('/api/bookings', readBooking<Booking[]>, { refreshInterval: 4500 })
  const { data: latest } = useSWR(pass ? bookingKey(pass.booking.id) : null, readBooking<Booking>, { refreshInterval: 1200, dedupingInterval: 800, fallbackData: pass?.booking })
  const display = latest?.id === pass?.booking.id ? latest : pass?.booking
  const state = pass && display ? display.status === 'closed' ? display.confirmedAt ? 'settled' : 'cancelled' : display.status === 'confirmed' && !pass.unlock ? 'approved' : null : null
  useEffect(() => { setOrigin(window.location.origin) }, [])
  useEffect(() => {
    if (!state || !pass) return
    const id = pass.booking.id
    const timer = window.setTimeout(() => {
      setPass((previous) => previous?.booking.id === id ? null : previous)
      if (state === 'settled') {
        window.requestAnimationFrame(() => {
          window.history.replaceState(window.history.state, '', window.location.pathname)
          document.getElementById('top')?.focus({ preventScroll: true })
          window.scrollTo({ top: 0, behavior: 'instant' })
        })
      }
    }, state === 'settled' ? 4300 : 3300)
    return () => window.clearTimeout(timer)
  }, [state, pass])
  useEffect(() => {
    if (!state) return
    if (state !== 'cancelled') play(state === 'settled' ? 'complete' : 'unlock')
    void mutate()
  }, [state, mutate, play])
  const openPass = (booking: Booking, unlock: boolean) => { play('select'); setPass({ booking, unlock }) }
  return <main id="main-content">
    <SpatialEffects />
    <SpatialHero origin={origin} onBookingChange={mutate} />
    <LockerNetwork onSelect={(location) => { play('select'); setSelected(location) }} />
    <section id="manage-bookings" className="wrap content-section">
      <div className="section-heading"><div><p className="eyebrow telemetry"><span className="status-dot" />03 / BOOKING CONTROL</p><h2>Your <em>bookings.</em></h2></div><div className="booking-heading-copy"><p>Open your access pass, check your time, or scan to settle an active locker.</p><a href="/access">Find by booking ID <ArrowUpRight size={15} /></a></div></div>
      <div className="booking-list">
        {isLoading && <ScanPulse label="Syncing bookings" />}
        {listError && !recent && <p className="booking-empty" role="status">Booking history is unavailable right now. Try reloading in a moment.</p>}
        {!isLoading && !listError && !recent?.length && <p className="booking-empty"><Ticket size={22} /> No bookings yet. Pick a locker to get started.</p>}
        {recent?.map((booking) => <article key={booking.id} className="booking-row">
          <span className="booking-icon"><QrCode size={22} /></span>
          <div className="booking-row-copy"><h3>{booking.location} <span>· {booking.lockerSize}</span></h3><p className="telemetry">{booking.id} / {booking.hours}H RESERVED</p></div>
          <div className="booking-row-status"><b>{asEuro(booking.status === 'closed' && booking.confirmedAt ? finalTotal(booking) : bookedTotal(booking))}</b><span className="telemetry">{booking.status === 'closed' ? booking.confirmedAt ? 'Settled' : 'Cancelled' : booking.status}</span><Countdown booking={booking} /></div>
          <div className="booking-row-actions">{booking.status !== 'closed' && <button type="button" className="action action-secondary" onClick={() => openPass(booking, booking.status === 'confirmed')}>{booking.status === 'confirmed' ? 'Unlock locker' : 'Get QR pass'} <ScanLine size={16} /></button>}<a className="icon-action" href={accessPath(booking.id)} aria-label={`View booking ${booking.id}`}><ArrowUpRight size={18} /></a></div>
        </article>)}
      </div>
    </section>
    <FooterSections />
    {selected && <BookingDock location={selected} onClose={() => setSelected(null)} onBooked={(booking) => { setSelected(null); openPass(booking, false); void mutate() }} />}
    {pass && display && <PassDialog title={state === 'settled' ? 'Locker unlocked' : state === 'cancelled' ? 'Pass cancelled' : state === 'approved' ? 'Locker ready' : pass.unlock ? 'Scan to unlock' : 'Your access pass'} label={pass.unlock ? 'UNLOCK VERIFICATION' : 'DIGITAL ACCESS PASS'} onClose={() => setPass(null)}>
      {state ? <SuccessPass state={state} booking={display} /> : <><p className="muted">{pass.unlock ? 'Scan from a second device, check the final bill, then unlock the locker. This pass closes when the booking settles.' : 'Scan this pass with another device to confirm your reservation.'}</p><HolographicPass booking={display} unlock={pass.unlock} origin={origin} />{!pass.unlock && <DemoScan />}</>}
    </PassDialog>}
  </main>
}
