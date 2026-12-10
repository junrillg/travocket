import { describe, it, expect } from 'vitest';
import { validateTicket, safeLink, newId } from './ticket';
import type { Ticket } from './types';

const valid = (over: Partial<Ticket> = {}): Ticket => ({
  id: 'a', title: 'Teamlab', provider: 'Klook', startDate: '2026-12-20',
  codes: [{ id: 'c1', image: new Blob(['x']) }], createdAt: 0, ...over,
});

describe('validateTicket', () => {
  it('accepts a valid ticket', () => expect(validateTicket(valid())).toEqual([]));
  it('rejects empty title', () => expect(validateTicket(valid({ title: '' }))).toEqual(['Add a title']));
  it('rejects whitespace title', () => expect(validateTicket(valid({ title: '   ' }))).toEqual(['Add a title']));
  it('rejects empty provider', () => expect(validateTicket(valid({ provider: '' }))).toEqual(['Add a provider']));
  it('accepts a custom provider with icon and colour', () =>
    expect(validateTicket(valid({ provider: 'Night market tour', providerIcon: 'food', providerColor: 'amber' }))).toEqual([]));
  it('rejects a custom provider with no name', () =>
    expect(validateTicket(valid({ provider: ' ', providerIcon: 'food' }))).toEqual(['Add a provider']));
  it('rejects a custom provider named like a preset', () =>
    expect(validateTicket(valid({ provider: 'kkDAY', providerIcon: 'food', providerColor: 'red' }))).toEqual([
      'Pick "KKday" from the list, or use another name',
    ]));
  it('accepts an old free-text provider with no icon or colour', () =>
    expect(validateTicket(valid({ provider: 'Local operator' }))).toEqual([]));
  it('rejects whitespace provider', () => expect(validateTicket(valid({ provider: '  ' }))).toEqual(['Add a provider']));
  it('rejects missing start date', () => expect(validateTicket(valid({ startDate: '' }))).toEqual(['Pick a date']));
  it('rejects end before start', () =>
    expect(validateTicket(valid({ endDate: '2026-12-19' }))).toEqual(['End date is before the start date']));
  it('accepts end equal to start', () => expect(validateTicket(valid({ endDate: '2026-12-20' }))).toEqual([]));
  it('rejects no codes', () => expect(validateTicket(valid({ codes: [] }))).toEqual(['Add at least one voucher']));
  it('rejects javascript: link', () =>
    expect(validateTicket(valid({ link: 'javascript:alert(1)' }))).toEqual([
      'Booking link must start with http:// or https://',
    ]));
  it('accepts https link', () => expect(validateTicket(valid({ link: 'https://example.com/b/123' }))).toEqual([]));
  it('accepts empty link', () => expect(validateTicket(valid({ link: '' }))).toEqual([]));
  it('rejects a non-http ticket link, naming the voucher', () => {
    const codes = [
      { id: 'c1', link: 'https://ok.example', image: new Blob(['x']) },
      { id: 'c2', link: 'klook://x', image: new Blob(['x']) },
    ];
    expect(validateTicket(valid({ codes }))).toEqual(['Voucher 2 link must start with http:// or https://']);
  });
  it('accepts codes without links and a booking number', () =>
    expect(validateTicket(valid({ ref: 'KL-123' }))).toEqual([]));
  it('returns all messages in field order', () =>
    expect(validateTicket(valid({ title: '', provider: '', startDate: '', codes: [], link: 'nope' }))).toEqual([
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
