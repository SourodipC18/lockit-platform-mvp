import { randomInt, randomUUID } from 'node:crypto'
import { and, desc, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { NextRequest, NextResponse } from 'next/server'
import { Pool } from 'pg'
import { hourlyRate, locations, lockerSizes } from '@/lib/booking-display'

const db = drizzle(new Pool({ connectionString: process.env.DATABASE_URL }))
const bookings = pgTable('lockit_bookings', {
  id: text('id').notNull(),
  location: text('location').notNull(),
  lockerSize: text('locker_size').notNull(),
  hours: integer('hours').notNull(),
  name: text('customer_name'),
  email: text('customer_email'),
  status: text('status').notNull(),
  accessCode: text('access_code').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
  overtimeFeeCents: integer('overtime_fee_cents'),
})
const details = { id: bookings.id, location: bookings.location, lockerSize: bookings.lockerSize, hours: bookings.hours, status: bookings.status, accessCode: bookings.accessCode, confirmedAt: bookings.confirmedAt, overtimeFeeCents: bookings.overtimeFeeCents }
const listFields = { ...details, accessCode: sql<string>`''` }
const bookingCookie = 'moveit-bookings'
const isBookingId = (id: unknown): id is string => typeof id === 'string' && /^(?:LK-[A-F0-9]{8}|MI-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(id)
const mine = (request: NextRequest) => (request.cookies.get(bookingCookie)?.value ?? '').split(',').filter(isBookingId).slice(0, 20)
const withRate = <T extends { location: string }>(row: T) => ({ ...row, pricePerHour: hourlyRate(row.location) })
const respond = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const fail = (error: string, status: number) => respond({ error }, status)
const overtime = sql<number>`greatest(0, ceil((extract(epoch from (now() - ${bookings.confirmedAt})) - ${bookings.hours} * 3600) / 3600))::int * 200`

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Invalid booking request.', 400)
  const { action = 'create', id, location, lockerSize, hours, name, email } = body

  if (action === 'create') {
    const duration = typeof hours === 'number' || typeof hours === 'string' ? Number(hours) : 0
    if (!locations.some((site) => site.name === location && site.available > 0) || !lockerSizes.some((size) => size.name === lockerSize) || !Number.isInteger(duration) || duration < 1 || duration > 12 || (name !== undefined && (typeof name !== 'string' || name.length > 100)) || (email !== undefined && (typeof email !== 'string' || email.length > 254))) return fail('Check your locker and booking details.', 400)
    const bookingId = `MI-${randomUUID()}`
    const [created] = await db.insert(bookings).values({ id: bookingId, location, lockerSize, hours: duration, name: name?.trim() || 'Guest', email: email?.trim().toLowerCase() || '', accessCode: String(randomInt(100000, 1000000)), status: 'pending', overtimeFeeCents: 0 }).returning(details)
    const response = respond(withRate(created), 201)
    const secure = request.nextUrl.protocol === 'https:'
    const preview = secure && process.env.VERCEL_ENV !== 'production'
    response.cookies.set(bookingCookie, [bookingId, ...mine(request)].slice(0, 20).join(','), { httpOnly: true, sameSite: preview ? 'none' : 'lax', partitioned: preview, secure, path: '/', maxAge: 60 * 60 * 24 * 30 })
    return response
  }

  if (!['approve', 'start', 'close', 'unlock', 'sync-overtime'].includes(action)) return fail('Unknown booking action.', 400)
  if (!isBookingId(id)) return fail('A valid booking ID is required.', 400)
  const byId = eq(bookings.id, id)
  if (action === 'sync-overtime') {
    const [current] = await db.select({ id: bookings.id, overtimeFeeCents: overtime }).from(bookings).where(and(byId, eq(bookings.status, 'confirmed'), isNotNull(bookings.confirmedAt))).limit(1)
    return current ? respond(current) : fail('No active booking was found.', 404)
  }
  const condition = action === 'unlock' ? and(byId, eq(bookings.status, 'confirmed'), isNotNull(bookings.confirmedAt)) : action === 'close' ? and(byId, ne(bookings.status, 'confirmed'), ne(bookings.status, 'closed')) : and(byId, ne(bookings.status, 'closed'))
  const [updated] = await db.update(bookings).set(action === 'unlock' ? { status: 'closed', overtimeFeeCents: overtime } : action === 'close' ? { status: 'closed', overtimeFeeCents: 0 } : { status: 'confirmed', confirmedAt: sql`coalesce(${bookings.confirmedAt}, now())` }).where(condition).returning(details)
  if (updated) return respond(withRate(updated))
  const [current] = await db.select(details).from(bookings).where(byId).limit(1)
  return current?.status === 'closed' && ((action === 'unlock' && current.confirmedAt) || (action === 'close' && !current.confirmedAt)) ? respond(withRate(current)) : fail('That booking is unavailable for this action.', current ? 409 : 404)
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id')
  if (id === null) {
    const ids = mine(request)
    if (!ids.length) return respond([])
    const rows = await db.select(listFields).from(bookings).where(inArray(bookings.id, ids)).orderBy(desc(bookings.createdAt)).limit(20)
    return respond(rows.map(withRate))
  }
  if (!isBookingId(id)) return fail('Booking not found.', 404)
  const [row] = await db.select(details).from(bookings).where(eq(bookings.id, id)).limit(1)
  return row ? respond(withRate(row)) : fail('Booking not found.', 404)
}
