import type { Event } from '../api/types';

/** Mirrors the API rule: at most ten tickets in one booking. */
export const MAX_TICKETS_PER_BOOKING = 10;

export interface BookingLimits {
  min: number;
  max: number;
  disabled: boolean;
  reason: string | null;
}

/**
 * The UI mirrors the server rules so the Book button can explain itself, but the
 * API is still the source of truth: it re-checks every booking.
 */
export function bookingLimits(event: Event, now = new Date()): BookingLimits {
  const hasStarted =
    event.status === 'started' || new Date(event.startsAt).getTime() <= now.getTime();

  if (hasStarted) {
    return { min: 0, max: 0, disabled: true, reason: 'Already started' };
  }
  if (event.seatsAvailable <= 0) {
    return { min: 0, max: 0, disabled: true, reason: 'Sold out' };
  }
  return {
    min: 1,
    max: Math.min(event.seatsAvailable, MAX_TICKETS_PER_BOOKING),
    disabled: false,
    reason: null,
  };
}

export function clampTickets(value: number, limits: BookingLimits): number {
  if (limits.disabled) return 0;
  const whole = Math.floor(value);
  if (!Number.isFinite(whole)) return limits.min;
  return Math.min(Math.max(whole, limits.min), limits.max);
}

/** Rounds to paise so 0.1 * 3 never shows up as 0.30000000000000004. */
export function totalPrice(price: number, tickets: number): number {
  return Math.round(price * tickets * 100) / 100;
}
