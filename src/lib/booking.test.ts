import { describe, it, expect } from 'vitest';
import { validateBooking, safeLink, newId } from './booking';
import type { Booking } from './types';

const valid = (over: Partial<Booking> = {}): Booking => ({
  id: 'a', title: 'Teamlab', provider: 'Klook', startDate: '2026-12-20',
  codes: [{ id: 'c1', image: new Blob(['x']) }], createdAt: 0, ...over,
});

describe('validateBooking', () => {
  it('accepts a valid booking', () => expect(validateBooking(valid())).toEqual([]));
  it('rejects empty title', () => expect(validateBooking(valid({ title: '' }))).toEqual(['Add a title']));
  it('rejects whitespace title', () => expect(validateBooking(valid({ title: '   ' }))).toEqual(['Add a title']));
  it('rejects empty provider', () => expect(validateBooking(valid({ provider: '' }))).toEqual(['Add a provider']));
  it('accepts a custom provider with icon and colour', () =>
    expect(validateBooking(valid({ provider: 'Night market tour', providerIcon: 'food', providerColor: 'amber' }))).toEqual([]));
  it('rejects a custom provider with no name', () =>
    expect(validateBooking(valid({ provider: ' ', providerIcon: 'food' }))).toEqual(['Add a provider']));
  it('rejects a custom provider named like a preset', () =>
    expect(validateBooking(valid({ provider: 'kkDAY', providerIcon: 'food', providerColor: 'red' }))).toEqual([
      'Pick "KKday" from the list, or use another name',
    ]));
  it('accepts an old free-text provider with no icon or colour', () =>
    expect(validateBooking(valid({ provider: 'Local operator' }))).toEqual([]));
  it('rejects whitespace provider', () => expect(validateBooking(valid({ provider: '  ' }))).toEqual(['Add a provider']));
  it('rejects missing start date', () => expect(validateBooking(valid({ startDate: '' }))).toEqual(['Pick a date']));
  it('rejects end before start', () =>
    expect(validateBooking(valid({ endDate: '2026-12-19' }))).toEqual(['End date is before the start date']));
  it('accepts end equal to start', () => expect(validateBooking(valid({ endDate: '2026-12-20' }))).toEqual([]));
  it('rejects no codes', () => expect(validateBooking(valid({ codes: [] }))).toEqual(['Add at least one voucher']));
  it('rejects javascript: link', () =>
    expect(validateBooking(valid({ link: 'javascript:alert(1)' }))).toEqual([
      'Booking link must start with http:// or https://',
    ]));
  it('accepts https link', () => expect(validateBooking(valid({ link: 'https://example.com/b/123' }))).toEqual([]));
  it('accepts empty link', () => expect(validateBooking(valid({ link: '' }))).toEqual([]));
  it('rejects a non-http booking link, naming the voucher', () => {
    const codes = [
      { id: 'c1', link: 'https://ok.example', image: new Blob(['x']) },
      { id: 'c2', link: 'klook://x', image: new Blob(['x']) },
    ];
    expect(validateBooking(valid({ codes }))).toEqual(['Voucher 2 link must start with http:// or https://']);
  });
  it('accepts codes without links and a booking number', () =>
    expect(validateBooking(valid({ ref: 'KL-123' }))).toEqual([]));
  it('returns all messages in field order', () =>
    expect(validateBooking(valid({ title: '', provider: '', startDate: '', codes: [], link: 'nope' }))).toEqual([
      'Add a title', 'Add a provider', 'Pick a date', 'Add at least one voucher',
      'Booking link must start with http:// or https://',
    ]));
});

describe('safeLink', () => {
  it('blocks javascript:', () => expect(safeLink('javascript:alert(1)')).toBeUndefined());
  it('passes https', () => expect(safeLink('https://example.com/b/123')).toBe('https://example.com/b/123'));
  it('handles empty/undefined/garbage', () => {
    expect(safeLink()).toBeUndefined();
    expect(safeLink('')).toBeUndefined();
    expect(safeLink('not a url')).toBeUndefined();
  });
});

describe('newId', () => {
  it('newId is unique', () => expect(newId()).not.toBe(newId()));
});
