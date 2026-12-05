'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Box, Clock3 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { asEuro, hourlyRate, lockerSizes, updateBooking, type Booking, type LockerLocation } from '@/lib/booking-display'
import { PassDialog, ScanPulse } from './booking-pass'
import { resetTilt, tiltCard, useSoundFX } from './spatial-ui'

export function BookingDock({ location, onClose, onBooked }: { location: LockerLocation; onClose: () => void; onBooked: (booking: Booking) => void }) {
  const [size, setSize] = useState('Medium')
  const [hours, setHours] = useState(3)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { play } = useSoundFX()
  const price = asEuro(hourlyRate(location.name) * hours)
  const reserve = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const fields = new FormData(event.currentTarget)
    setError(''); setSaving(true); play('scan')
    try { onBooked(await updateBooking({ action: 'create', location: location.name, lockerSize: size, hours, name: fields.get('name'), email: fields.get('email') })) }
    catch { setError('We couldn’t hold this locker. Please try again.'); setSaving(false) }
  }
  return <PassDialog title={`Book ${location.name}`} label="RESERVATION DOCK" dock onClose={() => { if (!saving) onClose() }}>
    <form className="dock-form" onSubmit={reserve}>
      <p className="muted">{location.address} · {location.available} available</p>
      <fieldset><legend>Locker size</legend><div className="size-selector">{lockerSizes.map((item) => <label key={item.name} className="size-tile" data-selected={item.name === size} onPointerMove={tiltCard} onPointerLeave={resetTilt}><input type="radio" name="size" value={item.name} checked={item.name === size} onChange={() => { setSize(item.name); play('select') }} /><Box size={18} /><strong>{item.name}</strong><small>{item.detail}</small></label>)}</div></fieldset>
      <label className="duration-label"><span><Clock3 size={16} /> Duration <b>{hours} {hours === 1 ? 'hour' : 'hours'}</b></span><input type="range" min={1} max={12} step={1} value={hours} aria-label="Duration in hours" aria-valuetext={`${hours} hours`} onChange={(event) => { setHours(Number(event.target.value)); play('select') }} /><span className="range-labels telemetry"><span>1 hour</span><span>12 hours</span></span></label>
      <div className="dock-fields"><label>Your name<input name="name" autoComplete="name" placeholder="Alex Martin" maxLength={100} required /></label><label>Email address<input name="email" type="email" autoComplete="email" placeholder="alex@example.com" maxLength={254} required /></label></div>
      {error && <p role="alert" className="form-error">{error}</p>}
      {saving && <ScanPulse label="Creating reservation" />}
      <div className="dock-total"><span><small className="telemetry">Estimated total</small><AnimatePresence mode="popLayout" initial={false}><motion.b key={price} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -7 }}>{price}</motion.b></AnimatePresence></span><button className="action action-primary" type="submit" disabled={saving}>{saving ? 'Reserving…' : 'Initialize Booking'} <ArrowRight size={17} /></button></div>
    </form>
  </PassDialog>
}
