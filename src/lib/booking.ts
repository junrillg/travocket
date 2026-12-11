import { findPreset } from './providers';
import type { Booking } from './types';

export const newId = (): string => crypto.randomUUID();

export function safeLink(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

export function validateBooking(t: Booking): string[] {
  const errors: string[] = [];
  if (!t.title.trim()) errors.push('Add a title');
  if (!t.provider.trim()) errors.push('Add a provider');
  // A custom icon/colour on a preset name would be silently ignored (the preset wins).
  const preset = (t.providerIcon || t.providerColor) && findPreset(t.provider);
  if (preset) errors.push(`Pick "${preset.name}" from the list, or use another name`);
  if (!t.startDate) errors.push('Pick a date');
  if (t.startDate && t.endDate && t.endDate < t.startDate) errors.push('End date is before the start date');
  if (t.codes.length === 0) errors.push('Add at least one voucher');
  if (t.link && !safeLink(t.link)) errors.push('Booking link must start with http:// or https://');
  t.codes.forEach((c, i) => {
    if (c.link && !safeLink(c.link)) errors.push(`Voucher ${i + 1} link must start with http:// or https://`);
  });
  return errors;
}
