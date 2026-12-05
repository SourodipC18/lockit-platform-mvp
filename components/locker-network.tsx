'use client'

import { ArrowRight, ArrowUpRight, Clock3, LockKeyhole, MapPin, Plus, ScanLine } from 'lucide-react'
import { motion } from 'framer-motion'
import { locations, hourlyRate, asEuro, type LockerLocation } from '@/lib/booking-display'
import { Brand, Decode, resetTilt, tiltCard } from './spatial-ui'

const steps = [
  { title: 'Find your spot', copy: 'Pick a locker near your next stop, from the train station to the city centre.', Icon: MapPin },
  { title: 'Book by the hour', copy: 'Choose the size and time you need. See your price before you book.', Icon: Clock3 },
  { title: 'Scan and go', copy: 'Use your QR pass at the locker. Come back for your bag when you’re ready.', Icon: ScanLine },
]

export function LockerNetwork({ onSelect }: { onSelect: (location: LockerLocation) => void }) {
  return <>
    <section id="how-it-works" className="wrap content-section">
      <div className="section-heading"><div><p className="eyebrow telemetry"><span className="status-dot" /><Decode>01 / HOW IT WORKS</Decode></p><h2>Three steps.<br /><em>Two free hands.</em></h2></div><p>From that first train to the last coffee, your bag doesn&apos;t have to come along.</p></div>
      <div className="steps">{steps.map(({ title, copy, Icon }, index) => <article key={title} className="step"><div className="step-top"><Icon size={23} /><span className="telemetry">0{index + 1}</span></div><h3>{title}</h3><p>{copy}</p></article>)}</div>
    </section>
    <section id="locations" className="network-section"><div className="wrap content-section">
      <div className="section-heading"><div><p className="eyebrow telemetry"><span className="status-dot" /><Decode>02 / LOCKER NETWORK</Decode></p><h2>Find your <em>locker.</em></h2></div><a className="action action-secondary" href="https://www.google.com/maps/search/?api=1&query=Audencia%20Nantes" target="_blank" rel="noreferrer"><MapPin size={16} /> View Nantes map <ArrowUpRight size={15} /></a></div>
      <p className="network-caption">Choose a location to see locker sizes and reserve your time.</p>
      <div className="location-grid">{locations.map((location, index) => <motion.button type="button" key={location.name} className="locker-tile" disabled={!location.available} onClick={() => onSelect(location)} onPointerMove={tiltCard} onPointerLeave={resetTilt} whileTap={{ scale: .985 }} aria-label={`Book ${location.name}, ${location.available ? `${location.available} available` : 'unavailable'}`}>
        <span className="tile-top telemetry"><span>NODE / {String(index + 1).padStart(2, '0')}</span><span className={location.available ? 'tile-status available' : 'tile-status'}><i />{location.available ? `${location.available} available` : 'Occupied'}</span></span>
        <span className="tile-title">{location.name}</span><span className="tile-address">{location.address} · {location.distance}</span>
        <span className="tile-bottom"><span><b>{asEuro(hourlyRate(location.name))}</b> / hour</span>{location.available ? <ArrowRight size={19} /> : <LockKeyhole size={17} />}</span>
      </motion.button>)}</div>
    </div></section>
  </>
}

export function FooterSections() {
  return <>
    <section id="hosts" className="wrap content-section host-section"><div className="section-heading"><div><p className="eyebrow telemetry"><span className="status-dot" />FOR HOSTS</p><h2>Make space<br /> <em>for movement.</em></h2></div><p>A MoveIt locker gives visitors a place to leave their bags while bringing more people through your hotel, shop, or station.</p></div></section>
    <section className="wrap faq-section"><p className="eyebrow telemetry">GOOD TO KNOW</p><h2>Quick answers.</h2><div className="faq-list">
      {[['How long can I book a locker?', 'Reserve a locker for up to 12 hours. Your access pass shows how much time you have left.'], ['What do I need at the locker?', 'Bring the QR pass from your booking. You can open it on your phone or share the link with a device at the locker.'], ['What happens when I run over?', 'Your access page shows the overdue time. Any overtime fee appears in the final amount when you close the booking.']].map(([question, answer]) => <details key={question}><summary>{question}<Plus size={18} /></summary><p>{answer}</p></details>)}
    </div></section>
    <footer className="site-footer"><div className="wrap"><Brand /><p>Goodbye bags. Hello Nantes.</p><a href="#top">Back to top <ArrowUpRight size={15} /></a></div></footer>
  </>
}
