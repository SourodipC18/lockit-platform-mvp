'use client'

import { ArrowRight, Check, Copy, LockKeyholeOpen, ScanLine, X } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { accessPath, asEuro, bookingTiming, displayTime, finalTotal, type Booking } from '@/lib/booking-display'
import { Decode, resetTilt, tiltCard, useSoundFX } from './spatial-ui'

export function useClock(active = true) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active])
  return now
}

export function PassDialog({ title, label, onClose, children, dock = false }: { title: string; label: string; onClose: () => void; children: ReactNode; dock?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className={`pass-dialog ${dock ? 'dock-dialog' : ''}`} aria-labelledby={titleId} data-lenis-prevent onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div className="dialog-interior"><div className="dialog-heading"><div><p className="eyebrow telemetry"><span className="status-dot" />{label}</p><h2 id={titleId}>{title}</h2></div><button type="button" className="icon-action" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></div>{children}</div>
  </dialog>
}

export function Countdown({ booking }: { booking: Booking }) {
  const now = useClock(booking.status === 'confirmed')
  if (booking.status !== 'confirmed') return null
  const { duration, remaining, overtime } = bookingTiming(booking, now)
  return <span className="countdown telemetry" aria-label={`${displayTime(overtime || remaining)} ${overtime ? 'overdue' : 'remaining'}`}><span className="countdown-ring" style={{ background: `conic-gradient(var(--primary) ${Math.min(100, (remaining / Math.max(1, duration)) * 100)}%, var(--border) 0)` }} /><span>{displayTime(overtime || remaining)} {overtime ? 'overdue' : 'left'}</span></span>
}

export function HolographicPass({ booking, unlock = false, origin, compact = false }: { booking: Booking; unlock?: boolean; origin: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  const url = origin ? new URL(accessPath(booking.id, unlock), origin).href : ''
  const copy = async () => {
    if (!url) return
    try { await navigator.clipboard.writeText(url); setCopied(true) } catch { setCopied(false) }
  }
  return <>
    <div className="holo-pass" onPointerMove={compact ? undefined : tiltCard} onPointerLeave={compact ? undefined : resetTilt}>
      <div className="holo-meta telemetry"><span><ScanLine size={15} /> MOVEIT ACCESS PASS</span><span className={compact ? 'sr-only' : undefined}>{booking.id}</span></div>
      <div className="qr-frame">{url && <QRCodeSVG title={unlock ? 'Scan to unlock your MoveIt locker' : 'Scan to open your MoveIt booking'} value={url} size={compact ? 160 : 216} marginSize={4} level="M" bgColor="#fff" fgColor="#030305" />}{!compact && <span className="qr-scanline" aria-hidden="true" />}</div>
      <div className="holo-meta telemetry"><span>{booking.accessCode ? `CODE / ${booking.accessCode}` : 'MOVEIT DIGITAL KEY'}</span>{unlock ? <Countdown booking={booking} /> : <span>AWAITING SCAN</span>}</div>
    </div>
    <div className="pass-actions"><a className="action action-secondary" href={url || undefined} target="_blank" rel="noreferrer">Open access link <ArrowRight size={16} /></a><button className="action action-secondary" type="button" onClick={copy} disabled={!url}><Copy size={15} /> {copied ? 'Link copied' : 'Copy link'}</button></div>
  </>
}

export function ScanPulse({ label = 'Verifying access' }: { label?: string }) {
  return <div className="scan-pulse" role="status"><span className="sonar" aria-hidden="true"><ScanLine size={19} /></span><span className="telemetry"><Decode key={label}>{label}</Decode><span className="scan-beam" /></span></div>
}

export function SuccessPass({ state, booking, demo }: { state: 'approved' | 'settled' | 'cancelled'; booking?: Booking; demo?: boolean }) {
  const reduced = useReducedMotion()
  const Icon = state === 'settled' || demo ? LockKeyholeOpen : state === 'cancelled' ? X : Check
  return <motion.div className="success-pass" initial={reduced ? false : { rotateY: -78, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: .5 }} role="status">
    <div className="success-emblem"><Icon size={27} />{!reduced && Array.from({ length: 8 }, (_, index) => <i key={index} style={{ transform: `rotate(${index * 45}deg)` }} />)}</div>
    <p className="telemetry">{demo ? 'SIMULATION / NO LIVE ACTION' : state === 'cancelled' ? 'STATUS / CANCELLED' : 'STATUS / CONFIRMED'}</p>
    <strong>{demo ? 'Locker unlocked' : state === 'settled' ? 'Locker settled' : state === 'cancelled' ? 'Booking cancelled' : 'Booking confirmed'}</strong>
    {state === 'settled' && booking && <p>Final amount due <b>{asEuro(finalTotal(booking))}</b></p>}
  </motion.div>
}

export function ReleaseSlider({ onRelease, disabled }: { onRelease: () => void; disabled?: boolean }) {
  const [value, setValue] = useState(0)
  return <div className="release-control">
    <label><span className="telemetry">Slide to release &amp; complete</span><input aria-label="Slide to release and complete" type="range" min={0} max={100} value={value} disabled={disabled} onChange={(event) => { const next = Number(event.target.value); setValue(next); if (next >= 100) onRelease() }} onPointerUp={() => { if (value < 100) setValue(0) }} onBlur={() => setValue(0)} /></label>
    <button className="action action-secondary" type="button" disabled={disabled} onClick={onRelease}>Complete booking <ArrowRight size={16} /></button>
  </div>
}

export function DemoScan() {
  const [step, setStep] = useState(0)
  const { play } = useSoundFX()
  useEffect(() => {
    if (step < 1 || step > 3) return
    const timer = window.setTimeout(() => { if (step === 3) play('unlock'); setStep(step + 1) }, step === 1 ? 600 : 370)
    return () => window.clearTimeout(timer)
  }, [step, play])
  if (step === 5) return <p className="muted" role="status">Demo complete. Your reservation was not changed.</p>
  if (step === 4) return <><SuccessPass state="approved" demo /><ReleaseSlider onRelease={() => { play('complete'); setStep(5) }} /></>
  if (step > 0) return <ScanPulse label={['', 'Verifying token', 'Handshake OK', 'Disengaging lock'][step]} />
  return <div className="demo-scan"><button className="action action-secondary" type="button" onClick={() => { play('scan'); setStep(1) }}>Simulate Scan &amp; Approve</button><small>Demo only · does not change this booking</small></div>
}
