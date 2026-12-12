import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDateTime, startLabel } from './format';

describe('formatCurrency', () => {
  it('formats whole rupees the Indian way', () => {
    expect(formatCurrency(2499)).toBe('₹2,499');
    expect(formatCurrency(0)).toBe('₹0');
  });

  it('keeps paise when the price has them', () => {
    expect(formatCurrency(499.5)).toBe('₹499.50');
  });
});

describe('formatDateTime', () => {
  it('renders a readable date and time', () => {
    const text = formatDateTime('2027-03-15T13:30:00.000Z');
    expect(text).toMatch(/2027/);
    expect(text).toMatch(/Mar/);
  });
});

describe('startLabel', () => {
  const now = new Date('2027-01-01T10:00:00.000Z');

  it('says Started for a past event', () => {
    expect(startLabel('2026-12-31T10:00:00.000Z', now)).toBe('Started');
  });

  it('says Today for an event later the same day', () => {
    expect(startLabel('2027-01-01T18:00:00.000Z', now)).toBe('Today');
  });

  it('says Tomorrow for the next day', () => {
    expect(startLabel('2027-01-02T18:00:00.000Z', now)).toBe('Tomorrow');
  });

  it('counts days for anything further out', () => {
    expect(startLabel('2027-01-11T18:00:00.000Z', now)).toBe('In 10 days');
  });
});
