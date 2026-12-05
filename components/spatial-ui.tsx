'use client'

import { MotionConfig, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import Lenis from 'lenis'
import { AudioLines, MoveUpRight, VolumeX } from 'lucide-react'
import Link from 'next/link'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

const sounds = {
  hover: [[860, 630, .027, 0, .022]],
  select: [[520, 265, .061, 0, .04], [96, 63, .06, 0, .055]],
  scan: [[120, 760, .6, 0, .035]],
  unlock: [[135, 85, .075, 0, .065], [440, 660, .18, .08, .043], [665, 990, .22, .19, .04]],
  complete: [[740, 590, .15, 0, .043], [520, 390, .27, .12, .04]],
} as const

type Sound = keyof typeof sounds
const SoundContext = createContext({ enabled: false, toggle: () => {}, play: (_sound: Sound) => {} })
export const useSoundFX = () => useContext(SoundContext)

export function SpatialProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const lastHover = useRef(0)
  useEffect(() => { try { setEnabled(localStorage.getItem('moveit-audio') === 'on') } catch {} }, [])
  const play = useCallback((key: Sound) => {
    if (!enabled) return
    if (key === 'hover' && performance.now() - lastHover.current < 75) return
    if (key === 'hover') lastHover.current = performance.now()
    if (key === 'select' || key === 'unlock') {
      if (window.matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(key === 'select' ? 10 : [15, 30, 20])
    }
    if (!('AudioContext' in window) || (!audio.current && !navigator.userActivation?.hasBeenActive)) return
    try {
      const context = audio.current ?? (audio.current = new AudioContext())
      if (context.state === 'suspended') void context.resume().catch(() => {})
      for (const [from, to, duration, delay, volume] of sounds[key]) {
        const start = context.currentTime + delay
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const filter = context.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 2000
        oscillator.type = from < 180 ? 'triangle' : 'sine'
        oscillator.frequency.setValueAtTime(from, start)
        oscillator.frequency.exponentialRampToValueAtTime(to, start + duration)
        gain.gain.setValueAtTime(.0001, start)
        gain.gain.exponentialRampToValueAtTime(volume, start + .008)
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration)
        oscillator.connect(filter).connect(gain).connect(context.destination)
        oscillator.onended = () => { oscillator.disconnect(); filter.disconnect(); gain.disconnect() }
        oscillator.start(start)
        oscillator.stop(start + duration)
      }
    } catch {}
  }, [enabled])
  const toggle = () => {
    const next = !enabled
    if (next && 'AudioContext' in window) {
      try {
        const context = audio.current ?? (audio.current = new AudioContext())
        void context.resume().catch(() => {})
      } catch {}
    }
    setEnabled(next)
    try { localStorage.setItem('moveit-audio', next ? 'on' : 'off') } catch {}
  }
  return <MotionConfig reducedMotion="user"><SoundContext.Provider value={{ enabled, toggle, play }}>{children}</SoundContext.Provider></MotionConfig>
}

export function Brand() {
  return <Link className="brand" href="/" aria-label="MoveIt home"><span className="brand-mark"><MoveUpRight size={19} strokeWidth={3} /></span>moveit<span className="brand-period">.</span></Link>
}

export function AudioToggle() {
  const { enabled, toggle } = useSoundFX()
  return <button type="button" className="audio-toggle telemetry" aria-pressed={enabled} aria-label="Sound effects" onClick={toggle}>{enabled ? <AudioLines size={15} className="audio-bars" /> : <VolumeX size={15} />}<span>Audio / {enabled ? 'On' : 'Off'}</span></button>
}

export function SpatialEffects() {
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const x = useSpring(-50, { stiffness: 380, damping: 34 })
  const y = useSpring(-50, { stiffness: 380, damping: 34 })
  const reticle = useRef<HTMLDivElement>(null)
  const { play } = useSoundFX()
  useEffect(() => {
    if (reduced || !window.matchMedia('(pointer: fine)').matches) return
    const lenis = new Lenis({ autoRaf: true, anchors: { offset: -82 }, lerp: .12 })
    return () => lenis.destroy()
  }, [reduced])
  useEffect(() => {
    if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const root = document.documentElement
    let previous: HTMLElement | null = null
    const clearMagnet = () => { previous?.style.removeProperty('--magnet-x'); previous?.style.removeProperty('--magnet-y') }
    const track = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const element = event.target instanceof Element ? event.target.closest('a,button:not(:disabled),summary') : null
      const target = element instanceof HTMLElement ? element : null
      x.set(event.clientX); y.set(event.clientY)
      root.style.setProperty('--pointer-x', `${event.clientX}px`)
      root.style.setProperty('--pointer-y', `${event.clientY}px`)
      root.dataset.reticle = 'on'
      if (reticle.current) { reticle.current.dataset.visible = 'true'; reticle.current.dataset.active = String(Boolean(target)) }
      if (target !== previous) { clearMagnet(); if (target) play('hover') }
      if (target?.classList.contains('action')) {
        const { left, top, width, height } = target.getBoundingClientRect()
        target.style.setProperty('--magnet-x', `${(event.clientX - left - width / 2) * .08}px`)
        target.style.setProperty('--magnet-y', `${(event.clientY - top - height / 2) * .15}px`)
      }
      previous = target
    }
    const hide = () => { delete root.dataset.reticle; clearMagnet(); if (reticle.current) reticle.current.dataset.visible = 'false' }
    window.addEventListener('pointermove', track, { passive: true })
    root.addEventListener('pointerleave', hide)
    return () => { hide(); window.removeEventListener('pointermove', track); root.removeEventListener('pointerleave', hide) }
  }, [reduced, x, y, play])
  return <><motion.div aria-hidden="true" className="scroll-laser" style={{ scaleX: scrollYProgress }} /><motion.div aria-hidden="true" ref={reticle} className="reticle" style={{ x, y }}><i /></motion.div><div aria-hidden="true" className="pointer-spotlight" /></>
}

export function Decode({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced || !ref.current || !('IntersectionObserver' in window)) return
    const node = ref.current
    let timer = 0
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      let frame = 0
      timer = window.setInterval(() => {
        node.textContent = [...children].map((letter, index) => letter === ' ' || index < frame * 2 ? letter : '0137+/'[(frame + index * 3) % 6]).join('')
        if (++frame * 2 >= children.length + 2) window.clearInterval(timer)
      }, 27)
    })
    observer.observe(node)
    return () => { observer.disconnect(); window.clearInterval(timer); node.textContent = children }
  }, [children, reduced])
  return <><span className="sr-only">{children}</span><span ref={ref} aria-hidden="true">{children}</span></>
}

export function tiltCard(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const { currentTarget: target, clientX, clientY } = event
  const { left, top, width, height } = target.getBoundingClientRect()
  const x = (clientX - left) / width
  const y = (clientY - top) / height
  target.style.setProperty('--tilt-x', `${(0.5 - y) * 8}deg`)
  target.style.setProperty('--tilt-y', `${(x - 0.5) * 8}deg`)
  target.style.setProperty('--shine-x', `${x * 100}%`)
  target.style.setProperty('--shine-y', `${y * 100}%`)
}

export function resetTilt(event: PointerEvent<HTMLElement>) {
  for (const property of ['--tilt-x', '--tilt-y', '--shine-x', '--shine-y']) event.currentTarget.style.removeProperty(property)
}
