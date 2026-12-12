import { describe, expect, it } from 'vitest';
import type { Event } from '../api/types';
import { bookingLimits, clampTickets, totalPrice } from './booking';

const DAY = 86_400_000;

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 1,
  code: 'SHOW-1',
  name: 'Sunburn Arena',
  venue: 'Nehru Stadium',
  category: 'concert',
  startsAt: new Date(Date.now() + 7 * DAY).toISOString(),
  price: 500,
  totalSeats: 100,
  seatsBooked: 0,
  seatsAvailable: 100,
  status: 'upcoming',
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

describe('bookingLimits', () => {
  it('allows between one ticket and the seats available', () => {
    expect(bookingLimits(makeEvent({ seatsAvailable: 4 }))).toEqual({
      min: 1,
      max: 4,
      disabled: false,
      reason: null,
    });
  });

  it('caps one booking at ten tickets even when more seats are free', () => {
    expect(bookingLimits(makeEvent({ seatsAvailable: 50 })).max).toBe(10);
  });

  it('disables booking when the event is sold out', () => {
    expect(bookingLimits(makeEvent({ seatsAvailable: 0 }))).toMatchObject({
      disabled: true,
      reason: 'Sold out',
      max: 0,
    });
  });

  it('disables booking once the event has started', () => {
    expect(bookingLimits(makeEvent({ status: 'started' }))).toMatchObject({
      disabled: true,
      reason: 'Already started',
    });
  });

  it('disables booking when the start time has passed even if the payload says upcoming', () => {
    const event = makeEvent({ startsAt: new Date(Date.now() - 1000).toISOString() });
    expect(bookingLimits(event).disabled).toBe(true);
  });
});

describe('clampTickets', () => {
  const limits = { min: 1, max: 4, disabled: false, reason: null };

  it('keeps a valid count unchanged', () => {
    expect(clampTickets(3, limits)).toBe(3);
  });

  it('never goes below the minimum', () => {
    expect(clampTickets(0, limits)).toBe(1);
    expect(clampTickets(-2, limits)).toBe(1);
  });

  it('never goes above the maximum', () => {
    expect(clampTickets(9, limits)).toBe(4);
  });

  it('rounds fractional input down to a whole ticket', () => {
    expect(clampTickets(2.7, limits)).toBe(2);
  });

  it('returns zero when booking is disabled', () => {
    expect(clampTickets(3, { min: 1, max: 0, disabled: true, reason: 'Sold out' })).toBe(0);
  });
});

describe('totalPrice', () => {
  it('multiplies the ticket price by the number of tickets', () => {
    expect(totalPrice(499, 3)).toBe(1497);
  });

  it('keeps paise accurate instead of drifting on floats', () => {
    expect(totalPrice(0.1, 3)).toBe(0.3);
    expect(totalPrice(499.99, 2)).toBe(999.98);
  });
});
