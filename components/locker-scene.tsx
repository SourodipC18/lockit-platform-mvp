'use client'

import { Canvas, useFrame } from '@react-three/fiber'
import { RoundedBox, useCursor } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { Component, Suspense, useMemo, useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'framer-motion'
import { Group, MathUtils, MeshStandardMaterial } from 'three'

type CabinetProps = { progress: MotionValue<number>; compact: boolean; ready: () => void; active: boolean; confirmed: boolean; onSelect?: () => void }

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

function Cabinet({ progress, compact, ready, active, confirmed, onSelect }: CabinetProps) {
  const [hovered, setHovered] = useState(false)
  useCursor(hovered && !active)
  const signal = confirmed ? '#00ff94' : '#00f0ff'
  const door = useRef<Group>(null)
  const led = useRef<MeshStandardMaterial>(null)
  const dust = useRef<Group>(null)
  const dustPositions = useMemo(() => Float32Array.from({ length: (compact ? 22 : 70) * 3 }, (_, i) => (Math.sin((i + 1) * 197.327) * 0.5 + 0.5) * (i % 3 === 1 ? 7 : 11) - (i % 3 === 1 ? 1 : 5)), [compact])
  const frames = useRef(0)
  useFrame(({ camera, clock, size }, dt) => {
    if (frames.current < 4 && ++frames.current === 4) ready()
    const p = progress.get()
    const approach = MathUtils.smoothstep(p, .33, .94)
    const open = active ? 1 : MathUtils.smoothstep(p, .52, .88)
    const damping = 1 - Math.exp(-dt * 5)
    const bookingDistance = Math.max(7.7, 8.35 * size.height / Math.max(1, size.width))
    camera.position.lerp(active ? { x: 1.7, y: 3.2, z: bookingDistance } : { x: 5.7 - p * 6.3, y: 3.65 - approach * .85, z: (compact ? 9.1 : 8.3) - approach * 3.85 }, damping)
    if (active) camera.lookAt(-.38, 2.31, .15)
    else camera.lookAt(-.16 - approach * 1.3, 2.15 + approach * .64, 0)
    if (door.current) door.current.rotation.y = MathUtils.damp(door.current.rotation.y, -open * 1.87, 7, dt)
    if (led.current) led.current.emissiveIntensity = confirmed ? 5 : 2 + (hovered ? 2 : 0) + open * (2 + Math.sin(clock.elapsedTime * 6) * .8)
    if (dust.current) dust.current.rotation.y = clock.elapsedTime * .032
  })
  return <>
    <ambientLight intensity={active ? 2.55 : 2.1} />
    <directionalLight position={[3, 7, 6]} intensity={active ? 4.3 : 3.3} color="#e2f1ff" />
    <directionalLight position={[-6, 4, -2]} intensity={3.2} color="#00f0ff" />
    <pointLight position={[-3, 1, 5]} intensity={12} color="#00f0ff" />
    <RoundedBox args={[4.45, .17, 1.77]} radius={.055} smoothness={2} position={[0, .06, -.64]}><meshStandardMaterial color="#273644" metalness={.7} roughness={.39} /></RoundedBox>
    <RoundedBox args={[4.18, 4.44, 1.48]} radius={.07} smoothness={2} position={[0, 2.35, -.75]}><meshStandardMaterial color="#252e3b" metalness={.65} roughness={.41} /></RoundedBox>
    {Array.from({ length: 12 }, (_, index) => {
      const x = (index % 3 - 1) * 1.35
      const y = 4.01 - Math.floor(index / 3) * 1.1
      const target = index === 3
      return <group key={index} position={[x, y, 0]}
        onClick={target && !active ? (event) => { event.stopPropagation(); setHovered(false); onSelect?.() } : undefined}
        onPointerOver={target && !active ? () => setHovered(true) : undefined}
        onPointerOut={target && !active ? () => setHovered(false) : undefined}>
        <mesh position={[0, 0, .032]}><boxGeometry args={[1.29, 1.04, .082]} /><meshStandardMaterial color={target ? '#152d33' : '#090e17'} /></mesh>
        {target && <><pointLight position={[0, 0, .35]} color={signal} intensity={confirmed ? 9 : 5} distance={1.4} /><mesh position={[0, .46, .078]}><boxGeometry args={[1.07, .025, .02]} /><meshStandardMaterial color={signal} emissive={signal} emissiveIntensity={confirmed ? 4 : 2} toneMapped={false} /></mesh></>}
        <group ref={target ? door : undefined} position={[-.635, 0, .095]}>
          <RoundedBox args={[1.26, 1.01, .12]} radius={.032} smoothness={1} position={[.635, 0, .025]}><meshStandardMaterial color={index % 3 === 0 ? '#354458' : '#293343'} metalness={.57} roughness={.42} /></RoundedBox>
          <mesh position={[1.1, 0, .091]}><boxGeometry args={[.083, .36, .024]} /><meshStandardMaterial color="#101620" metalness={.5} /></mesh>
          <mesh position={[1.1, .064, .107]}><boxGeometry args={[.019, .18, .012]} /><meshStandardMaterial ref={target ? led : undefined} color={target ? signal : '#00f0ff'} emissive={target ? signal : '#00f0ff'} emissiveIntensity={2.2} toneMapped={false} /></mesh>
          {Array.from({ length: 3 }, (_, notch) => <mesh key={notch} position={[.19 + notch * .061, .346, .088]}><boxGeometry args={[.04, .018, .008]} /><meshStandardMaterial color="#8d9aab" metalness={.28} /></mesh>)}
        </group>
      </group>
    })}
    <group ref={dust}><points><bufferGeometry><bufferAttribute attach="attributes-position" args={[dustPositions, 3]} /></bufferGeometry><pointsMaterial color="#8fc8d4" size={.016} transparent opacity={.54} depthWrite={false} /></points></group>
    {!compact && <EffectComposer multisampling={0}><Bloom mipmapBlur luminanceThreshold={1} intensity={.6} /></EffectComposer>}
  </>
}

export default function LockerScene({ onError, ...cabinet }: CabinetProps & { onError: () => void }) {
  return <SceneBoundary onError={onError}><Suspense fallback={null}><Canvas dpr={[1, cabinet.compact ? 1.15 : 1.5]} gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }} camera={{ position: cabinet.active ? [4, 3.8, 14] : [5.7, 3.65, 8.3], fov: 37 }} fallback={null}><Cabinet {...cabinet} /></Canvas></Suspense></SceneBoundary>
}
