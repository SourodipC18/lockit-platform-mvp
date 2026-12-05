export type Booking = {
  id: string
  location: string
  lockerSize: string
  hours: number
  status: 'pending' | 'confirmed' | 'closed'
  accessCode: string
  confirmedAt?: string | null
  overtimeFeeCents?: number | null
  pricePerHour?: number
}

export const lockerSizes = [
  { name: 'Small', detail: 'Day bag' },
  { name: 'Medium', detail: 'Cabin bag' },
  { name: 'Large', detail: 'Large suitcase' },
] as const

export const locations = [
  { name: 'Audencia Nantes', address: '8 route de la Jonelière', distance: '350 m', available: 8 },
  { name: 'Nantes Station', address: '27 boulevard de Stalingrad', distance: '1.7 km', available: 12 },
  { name: 'City Centre', address: '6 rue de la Fosse', distance: '2.1 km', available: 0 },
  { name: 'Île de Nantes', address: '2 boulevard Léon Bureau', distance: '3.4 km', available: 7 },
  { name: 'Bouffay', address: '10 rue de la Juiverie', distance: '2.5 km', available: 5 },
  { name: 'Graslin', address: 'Place Graslin', distance: '2.8 km', available: 8 },
  { name: 'Talensac Market', address: 'Rue de Talensac', distance: '2.4 km', available: 6 },
  { name: 'Erdre Campus', address: 'Route de la Chapelle-sur-Erdre', distance: '1.1 km', available: 9 },
  { name: 'Commerce', address: 'Place du Commerce', distance: '2.7 km', available: 0 },
  { name: 'Hangar à Bananes', address: 'Quai des Antilles', distance: '4.1 km', available: 8 },
]
export type LockerLocation = typeof locations[number]
export const hourlyRate = (location: string) => ['City Centre', 'Nantes Station', 'Graslin'].includes(location) ? 2 : 1.5
const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
export const asEuro = (amount: number) => euro.format(amount)
export const bookedTotal = (booking: Booking) => (booking.pricePerHour ?? hourlyRate(booking.location)) * booking.hours
export const finalTotal = (booking: Booking) => bookedTotal(booking) + (booking.overtimeFeeCents ?? 0) / 100
export const bookingKey = (id: string) => `/api/bookings?id=${encodeURIComponent(id)}`
export const accessPath = (id: string, unlock = false) => `/access?id=${encodeURIComponent(id)}${unlock ? '&action=unlock' : ''}`
export const displayTime = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':')

export function bookingTiming(booking: Booking, now: number) {
  const duration = booking.hours * 3600
  const elapsed = booking.confirmedAt && now ? Math.max(0, Math.floor((now - Date.parse(booking.confirmedAt)) / 1000)) : 0
  return { duration, remaining: Math.max(0, duration - elapsed), overtime: Math.max(0, elapsed - duration) }
}

export async function readBooking<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error(response.status === 404 ? 'This booking link is no longer available.' : 'Could not connect to the booking service.')
  return response.json()
}

export async function updateBooking(body: Record<string, unknown>): Promise<Booking> {
  const response = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!response.ok) throw new Error('Could not update your booking. Please try again.')
  return response.json()
}
