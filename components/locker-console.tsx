'use client'

import { ArrowLeft, ArrowRight, Check, Clock3, ScanLine, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { accessPath, asEuro, finalTotal, hourlyRate, locations, lockerSizes, updateBooking, type Booking } from '@/lib/booking-display'
import { Countdown, HolographicPass, ScanPulse } from './booking-pass'
import { useSoundFX } from './spatial-ui'

const bookableLocations = locations.filter(({ available }) => available > 0)

type LockerConsoleProps = {
  id: string
  booking: Booking | undefined
  origin: string
  visual: ReactNode
  onClose: () => void
  onBookingChange: (booking: Booking) => void
}

export function LockerConsole({ id, booking, origin, visual, onClose, onBookingChange }: LockerConsoleProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const submitting = useRef(false)
  const [details, setDetails] = useState(false)
  const [location, setLocation] = useState(bookableLocations[0].name)
  const [size, setSize] = useState('Medium')
  const [hours, setHours] = useState(3)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { play } = useSoundFX()
  const estimatedTotal = asEuro(hourlyRate(location) * hours)
  const stage = booking?.status ?? (details ? 'details' : 'setup')
  const settled = Boolean(booking?.confirmedAt)
  const title = stage === 'confirmed' ? 'Booking confirmed' : stage === 'closed' ? settled ? 'Booking complete' : 'Booking cancelled' : stage === 'pending' ? 'Your QR pass' : stage === 'details' ? 'Your details' : 'Book a locker'

  const previousStage = useRef(stage)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
    if (previousStage.current !== stage) titleRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    previousStage.current = stage
  }, [stage])

  const submit = async (data: Record<string, unknown>) => {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError('')
    play('scan')
    try { onBookingChange(await updateBooking(data)) }
    catch { setError(data.action === 'create' ? 'We couldn’t reserve this locker. Please try again.' : 'We couldn’t confirm this booking. Please try again.') }
    finally { submitting.current = false; setBusy(false) }
  }

  const reserve = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit({ action: 'create', location, lockerSize: size, hours, name: name.trim() })
  }

  return <dialog ref={dialogRef} id={id} className="locker-immersive" aria-labelledby={titleId} data-lenis-prevent onCancel={(event) => { event.preventDefault(); if (!submitting.current) onClose() }}>
    <header className="locker-immersive-header">
      <span className="telemetry"><span className="status-dot" /> MOVEIT / LOCKER STATION</span>
      <button className="icon-action" type="button" onClick={onClose} disabled={busy} aria-label="Close locker console"><X size={20} /></button>
    </header>
    <div className="locker-immersive-scroll">
      <div className="locker-immersive-layout">
        {visual}
        <div className="locker-console" data-confirmed={stage === 'confirmed'}>
          <header className="locker-console-header"><p className="telemetry locker-console-step">{stage === 'setup' ? '01 / LOCKER SETUP' : stage === 'details' ? '02 / RESERVATION' : stage === 'pending' ? '03 / ACCESS PASS' : '04 / BOOKING STATUS'}</p><h2 ref={titleRef} id={titleId} tabIndex={-1}>{title}</h2></header>
          {stage === 'setup' && <form className="locker-console-form" onSubmit={(event) => { event.preventDefault(); play('select'); setDetails(true) }}>
            <label className="locker-console-field">Location<select value={location} onChange={(event) => setLocation(event.target.value)}>{bookableLocations.map((site) => <option value={site.name} key={site.name}>{site.name}</option>)}</select></label>
            <fieldset className="locker-console-sizes"><legend>Locker size</legend><div>{lockerSizes.map((item) => <label key={item.name} data-selected={size === item.name}><input className="sr-only" type="radio" name="hero-locker-size" checked={size === item.name} onChange={() => setSize(item.name)} /><span>{item.name}</span><small>{item.detail}</small></label>)}</div></fieldset>
            <label className="duration-label"><span><Clock3 size={16} /> Duration <b>{hours} {hours === 1 ? 'hour' : 'hours'}</b></span><input type="range" min={1} max={12} step={1} value={hours} aria-label="Locker duration in hours" aria-valuetext={`${hours} ${hours === 1 ? 'hour' : 'hours'}`} onChange={(event) => setHours(Number(event.target.value))} /></label>
            <div className="locker-console-footer"><span>Est. total <strong>{estimatedTotal}</strong></span><button type="submit" className="action action-primary">Continue <ArrowRight size={16} /></button></div>
          </form>}
          {stage === 'details' && <form className="locker-console-form" onSubmit={reserve}>
            <p className="muted">{location} · {size} · {hours} {hours === 1 ? 'hour' : 'hours'}</p>
            <label className="locker-console-field">Your name<input name="name" autoComplete="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} required pattern={'.*\\S.*'} readOnly={busy} /></label>
            {error && <p role="alert" className="form-error">{error}</p>}
            <div className="locker-console-footer"><button className="action action-secondary" type="button" disabled={busy} onClick={() => { setError(''); setDetails(false) }}><ArrowLeft size={16} /> Back</button><button className="action action-primary" type="submit" disabled={busy}>{busy ? 'Reserving…' : `Reserve · ${estimatedTotal}`} <ArrowRight size={16} /></button></div>
          </form>}
          {stage === 'pending' && booking && <div className="locker-console-form">
            <p className="muted">Scan with another device or confirm here to start your booking.</p>
            <HolographicPass booking={booking} origin={origin} compact />
            {error && <p role="alert" className="form-error">{error}</p>}
            {busy && <ScanPulse label="Confirming booking" />}
            <button className="action action-primary" type="button" disabled={busy} onClick={() => void submit({ action: 'approve', id: booking.id })}>Confirm booking here <ScanLine size={16} /></button>
          </div>}
          {stage === 'confirmed' && booking && <div className="locker-console-form">
            <div className="locker-console-confirmed" role="status"><Check size={21} aria-hidden="true" /><div><strong>Locker ready</strong><p>{booking.location} · {booking.lockerSize}</p></div><Countdown booking={booking} /></div>
            <p className="muted">Your booking is active. You can find it here or under My bookings.</p>
            <a className="action action-secondary" href={accessPath(booking.id, true)}>View active booking <ArrowRight size={16} /></a>
          </div>}
          {stage === 'closed' && booking && <div className="locker-console-form"><p role="status" className="muted">{settled ? `Final amount: ${asEuro(finalTotal(booking))}.` : 'This access pass is no longer active.'}</p><a className="action action-secondary" href={accessPath(booking.id)}>View booking details <ArrowRight size={16} /></a></div>}
        </div>
      </div>
    </div>
  </dialog>
}
