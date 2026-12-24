import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
})

/** Formats an integer amount of rupiah, e.g. 22000 -> "Rp 22.000". */
export function formatRupiah(amount: number) {
  return rupiah.format(amount)
}

// Manado is WITA (UTC+8); pin the zone so the server's locale can't shift
// the clock times staff read off the order cards.
const clock = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Makassar",
})

export function formatClock(date: Date) {
  return clock.format(date)
}

const WITA_OFFSET_MS = 8 * 60 * 60 * 1000

const DAY_MS = 24 * 60 * 60 * 1000

/** Calendar day in WITA as YYYY-MM-DD. */
export function witaDayKey(date: Date) {
  return new Date(date.getTime() + WITA_OFFSET_MS).toISOString().slice(0, 10)
}

/** Midnight WITA of a YYYY-MM-DD day, or null when it is not a real date. */
export function parseWitaDay(day: string | null | undefined) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const midnight = new Date(`${day}T00:00:00+08:00`)
  if (Number.isNaN(midnight.getTime()) || witaDayKey(midnight) !== day) return null
  return midnight
}

/**
 * Midnight WITA (UTC+8), `daysAgo` days back. The cafe's day, not the server's,
 * decides which orders are "today" and where the queue numbering restarts.
 */
export function startOfWitaDay(daysAgo = 0) {
  const today = parseWitaDay(witaDayKey(new Date())) as Date
  return new Date(today.getTime() - daysAgo * DAY_MS)
}

export function startOfTodayWita() {
  return startOfWitaDay(0)
}

/** The moment a WITA day that starts at `midnight` ends (exclusive). */
export function endOfWitaDay(midnight: Date) {
  return new Date(midnight.getTime() + DAY_MS)
}

const dateTime = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Makassar",
})

export function formatDateTime(date: Date) {
  return dateTime.format(date)
}

/** Where an order goes: a table number, or takeaway when it has none. */
export function placeLabel(tableId: number | null) {
  return tableId === null ? "Bawa pulang" : `Meja ${tableId}`
}

export const PAYMENT_METHOD_LABEL = {
  TUNAI: "Tunai",
  QRIS: "QRIS",
  VIRTUAL_ACCOUNT: "Virtual Account",
} as const
