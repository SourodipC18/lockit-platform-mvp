'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import { ArrowDown, ArrowRight, MapPin, ScanLine, ShieldCheck } from 'lucide-react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AudioToggle, Brand, Decode } from './spatial-ui'

const LockerScene = dynamic(() => import('./locker-scene'), { ssr: false })
const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

function subscribeToReducedMotion(onChange: () => void) {
  const preference = window.matchMedia(reducedMotionQuery)
  preference.addEventListener('change', onChange)
  return () => preference.removeEventListener('change', onChange)
}

const getReducedMotion = () => window.matchMedia(reducedMotionQuery).matches
const getServerReducedMotion = () => true

export function SpatialHero() {
  const stage = useRef<HTMLElement>(null)
  const reduced = useSyncExternalStore(subscribeToReducedMotion, getReducedMotion, getServerReducedMotion)
  const [mode, setMode] = useState<'static' | 'compact' | 'full'>('static')
  const [inView, setInView] = useState(false)
  const [ready, setReady] = useState(false)
  const [sceneFailed, setSceneFailed] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const onSceneError = useCallback(() => setSceneFailed(true), [])
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start 80px', 'end end'] })
  const y = useTransform(scrollYProgress, [0, .85], [0, -42])
  const scale = useTransform(scrollYProgress, [0, .8], [1, .94])
  useEffect(() => {
    if (reduced || sceneFailed) {
      setReady(false)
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
      if (!entry.isIntersecting) setReady(false)
    }, { rootMargin: '160px' })
    observer.observe(stage.current)
    return () => { observer.disconnect(); mq.removeEventListener('change', sync) }
  }, [reduced, sceneFailed])
  const canShowScene = !reduced && !sceneFailed
  const showScene = canShowScene && inView && mode !== 'static'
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
          <div className="hero-visual" aria-label="MoveIt smart locker cabinet">
            <div className="hero-visual-top telemetry"><span><i /> FIELD UNIT / 01</span><span>MI–04</span></div>
            <div className="locker-gridlines" aria-hidden="true" />
            <div className="scene-poster"><Image src="/moveit-locker-bank.png" alt="Graphite smart lockers with cyan status lights" fill sizes="(min-width: 900px) 48vw, (min-width: 700px) 45vw, 95vw" priority /></div>
            {showScene && <div className="scene-canvas" data-ready={ready} aria-hidden="true"><LockerScene progress={scrollYProgress} compact={mode !== 'full'} ready={onReady} onError={onSceneError} /></div>}
            {showScene && !ready && <div className="scene-loading telemetry" aria-hidden="true">Calibrating display<span /></div>}
            <span className="visual-cross cross-left" aria-hidden="true">+</span><span className="visual-cross cross-right" aria-hidden="true">+</span>
            <div className="hero-visual-bottom telemetry"><span><span className="status-dot" /> SYSTEM ONLINE</span><span>SMART LOCKER NETWORK</span></div>
          </div>
        </div>
        <div className="hero-rail wrap"><div><MapPin size={16} /><span><b>10 locations</b><small>Across Nantes, FR</small></span></div><div><ScanLine size={17} /><span><b>QR access</b><small>No app download</small></span></div><div><ShieldCheck size={17} /><span><b>Book by the hour</b><small>Only reserve what you need</small></span></div><a className="telemetry" href="#how-it-works" aria-label="Scroll to how it works">Explore <ArrowDown size={15} /></a></div>
      </div>
    </section>
  </>
}
