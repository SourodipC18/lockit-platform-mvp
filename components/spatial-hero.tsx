'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import { ArrowDown, ArrowRight, DoorOpen, MapPin, ScanLine, ShieldCheck } from 'lucide-react'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { bookingKey, readBooking, type Booking } from '@/lib/booking-display'
import { LockerConsole } from './locker-console'
import { AudioToggle, Brand, Decode, useSoundFX } from './spatial-ui'

const LockerScene = dynamic(() => import('./locker-scene'), { ssr: false })
const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

function subscribeToReducedMotion(onChange: () => void) {
  const preference = window.matchMedia(reducedMotionQuery)
  preference.addEventListener('change', onChange)
  return () => preference.removeEventListener('change', onChange)
}

const getReducedMotion = () => window.matchMedia(reducedMotionQuery).matches
const getServerReducedMotion = () => true

type LockerVisualProps = {
  progress: MotionValue<number>
  compact: boolean
  showScene: boolean
  onSceneError: () => void
  status: Booking['status'] | undefined
  immersive?: boolean
  onSelect?: () => void
  children?: ReactNode
}

function LiveLocker({ progress, compact, onSceneError, immersive, confirmed, onSelect }: Pick<LockerVisualProps, 'progress' | 'compact' | 'onSceneError' | 'immersive' | 'onSelect'> & { confirmed: boolean }) {
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  return <>
    <div className="scene-canvas" data-ready={ready} aria-hidden="true"><LockerScene progress={progress} compact={compact} ready={onReady} onError={onSceneError} active={Boolean(immersive)} confirmed={confirmed} onSelect={onSelect} /></div>
    {!ready && <div className="scene-loading telemetry" aria-hidden="true">Calibrating display<span /></div>}
  </>
}

function LockerVisual({ progress, compact, showScene, onSceneError, status, immersive = false, onSelect, children }: LockerVisualProps) {
  const confirmed = status === 'confirmed'
  return <div className="hero-visual" data-immersive={immersive}>
    {!immersive && <div className="hero-visual-top telemetry"><span><i /> FIELD UNIT / 01</span><span>MI–04</span></div>}
    <div className="locker-gridlines" aria-hidden="true" />
    <div className="scene-poster"><Image src="/moveit-locker-bank.png" alt="" fill sizes={immersive ? '(min-width: 720px) 70vw, 100vw' : '(min-width: 700px) 48vw, 95vw'} priority={!immersive} /></div>
    {showScene && <LiveLocker progress={progress} compact={compact} onSceneError={onSceneError} immersive={immersive} confirmed={confirmed} onSelect={onSelect} />}
    <span className="visual-cross cross-left" aria-hidden="true">+</span><span className="visual-cross cross-right" aria-hidden="true">+</span>
    {children}
    <div className="hero-visual-bottom telemetry" data-confirmed={confirmed}><span><span className="status-dot" />{confirmed ? 'BOOKING CONFIRMED' : status === 'pending' ? 'AWAITING CONFIRMATION' : 'SYSTEM ONLINE'}</span><span>{immersive ? 'FIELD UNIT / MI–04' : 'SMART LOCKER NETWORK'}</span></div>
  </div>
}

export function SpatialHero({ origin, onBookingChange }: { origin: string; onBookingChange: () => void }) {
  const stage = useRef<HTMLElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const consoleId = useId()
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [bookingId, setBookingId] = useState<string>()
  const { play } = useSoundFX()
  const { mutate: mutateBooking } = useSWRConfig()
  const { data: booking } = useSWR(bookingId ? bookingKey(bookingId) : null, readBooking<Booking>, {
    refreshInterval: (current) => current?.status === 'closed' ? 0 : 1500,
  })
  const status = booking?.status
  const confirmed = status === 'confirmed'

  useEffect(() => {
    if (!status) return
    if (status === 'confirmed') play('unlock')
    onBookingChange()
  }, [status, onBookingChange, play])

  const acceptBooking = (next: Booking) => {
    void mutateBooking(bookingKey(next.id), next, { revalidate: false })
    setBookingId(next.id)
  }
  const openConsole = () => { play('select'); setConsoleOpen(true) }
  const closeConsole = () => {
    setConsoleOpen(false)
    window.requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }))
  }
  const reduced = useSyncExternalStore(subscribeToReducedMotion, getReducedMotion, getServerReducedMotion)
  const [mode, setMode] = useState<'static' | 'compact' | 'full'>('static')
  const [inView, setInView] = useState(false)
  const [sceneFailed, setSceneFailed] = useState(false)
  const onSceneError = useCallback(() => setSceneFailed(true), [])
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start 80px', 'end end'] })
  const y = useTransform(scrollYProgress, [0, .85], [0, -42])
  const scale = useTransform(scrollYProgress, [0, .8], [1, .94])
  useEffect(() => {
    if (reduced || sceneFailed) {
      setInView(false)
      setMode('static')
      return
    }
    if (!stage.current) return
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl) return
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    const mq = matchMedia('(min-width: 900px)')
    const sync = () => setMode(mq.matches ? 'full' : 'compact')
    sync()
    mq.addEventListener('change', sync)
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting)
    }, { rootMargin: '160px' })
    observer.observe(stage.current)
    return () => { observer.disconnect(); mq.removeEventListener('change', sync) }
  }, [reduced, sceneFailed])
  const canShowScene = !reduced && !sceneFailed
  const showScene = canShowScene && mode !== 'static'
  const visualProps = { progress: scrollYProgress, compact: mode !== 'full', onSceneError, status }
  return <>
    <header className="site-header"><div className="site-header-inner wrap">
      <Brand />
      <nav aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#locations">Locations</a><a href="#manage-bookings">My bookings</a></nav>
      <div className="header-actions"><AudioToggle /><a href="#locations" className="action action-small header-cta">Find a locker <ArrowRight size={15} /></a></div>
    </div></header>
    <section ref={stage} id="top" tabIndex={-1} className="hero-stage" data-spatial={canShowScene && mode === 'full'}>
      <div className="hero-sticky">
        <div className="hero-content wrap">
          <motion.div className="hero-copy" style={reduced ? undefined : { y, scale }}>
            <div className="eyebrow telemetry"><span className="status-dot" /><Decode>SMART STORAGE / NANTES</Decode></div>
            <h1 className="text-balance">Drop your bag.<br />Pick up <em>the city.</em></h1>
            <p>Smart lockers for wherever the day takes you. Book in seconds, unlock with your phone, and move through Nantes hands-free.</p>
            <div className="hero-actions"><a href="#locations" className="action action-primary">Find a locker <ArrowRight size={18} /></a><a href="#how-it-works" className="action action-secondary">See how it works <ArrowDown size={16} /></a></div>
          </motion.div>
          <LockerVisual {...visualProps} showScene={showScene && inView && !consoleOpen} onSelect={openConsole}>
            <button ref={launcher} type="button" className="action locker-launch" data-confirmed={confirmed} aria-haspopup="dialog" aria-controls={consoleOpen ? consoleId : undefined} onClick={openConsole}><DoorOpen size={17} />{booking ? status === 'pending' ? 'View QR pass' : 'View locker booking' : 'Open locker to book'}</button>
          </LockerVisual>
        </div>
        <div className="hero-rail wrap"><div><MapPin size={16} /><span><b>10 locations</b><small>Across Nantes, FR</small></span></div><div><ScanLine size={17} /><span><b>QR access</b><small>No app download</small></span></div><div><ShieldCheck size={17} /><span><b>Book by the hour</b><small>Only reserve what you need</small></span></div><a className="telemetry" href="#how-it-works" aria-label="Scroll to how it works">Explore <ArrowDown size={15} /></a></div>
      </div>
    </section>
    {consoleOpen && <LockerConsole id={consoleId} booking={booking} origin={origin} onBookingChange={acceptBooking} onClose={closeConsole} visual={<LockerVisual {...visualProps} showScene={showScene} immersive />} />}
  </>
}
