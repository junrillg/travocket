import { describe, it, expect } from 'vitest';
import {
  contrast, glyphOn, findPreset, resolveProvider, ICON_KEYS, ICON_LABELS, PROVIDER_PRESETS, SWATCHES,
} from './providers';

const ACCENT = '#0369a1';

describe('resolveProvider', () => {
  it('matches a booking preset case-insensitively, ignoring spaces', () =>
    expect(resolveProvider({ provider: '  kLOOK ' })).toEqual({
      kind: 'brand', label: 'Klook', mark: 'KL', bg: '#ff5b00', fg: '#0d1726',
    }));

  it('gives transport presets the accent tile with a white icon', () =>
    expect(resolveProvider({ provider: 'bus' })).toEqual({
      kind: 'icon', label: 'Bus', icon: 'bus', bg: ACCENT, fg: '#ffffff',
    }));

  it('a preset name wins over stored custom fields', () =>
    expect(resolveProvider({ provider: 'Flight', providerIcon: 'food', providerColor: 'red' })).toMatchObject({
      icon: 'plane', bg: ACCENT,
    }));

  it('uses the custom icon and colour', () =>
    expect(resolveProvider({ provider: 'Night market', providerIcon: 'food', providerColor: 'amber' })).toEqual({
      kind: 'icon', label: 'Night market', icon: 'food', bg: '#b45309', fg: '#ffffff',
    }));

  it('custom with an unknown colour key gets the default accent', () =>
    expect(resolveProvider({ provider: 'X', providerIcon: 'zoo', providerColor: 'neon' })).toMatchObject({
      icon: 'zoo', bg: ACCENT,
    }));

  it('falls back to the ticket icon for an unknown icon key', () =>
    expect(resolveProvider({ provider: 'X', providerIcon: 'rocket', providerColor: 'teal' })).toMatchObject({
      icon: 'ticket', bg: '#0f766e',
    }));

  it('an old free-text provider gets a neutral ticket tile', () =>
    expect(resolveProvider({ provider: 'Some local tour' })).toEqual({
      kind: 'icon', label: 'Some local tour', icon: 'ticket', bg: undefined, fg: undefined,
    }));
});

describe('registry', () => {
  it('finds presets by name, not by empty input', () => {
    expect(findPreset('hotels.com')?.name).toBe('Hotels.com');
    expect(findPreset('')).toBeUndefined();
  });

  it('has unique preset names', () =>
    expect(new Set(PROVIDER_PRESETS.map((p) => p.name.toLowerCase())).size).toBe(PROVIDER_PRESETS.length));

  it('every preset and swatch glyph reads at >= 4.5:1', () => {
    for (const { bg } of [...PROVIDER_PRESETS, ...SWATCHES]) expect(contrast(glyphOn(bg), bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('picks ink on light grounds and white on dark ones', () => {
    expect(glyphOn('#fddb32')).toBe('#0d1726');
    expect(glyphOn('#003580')).toBe('#ffffff');
  });

  it('labels every icon key', () => {
    for (const k of ICON_KEYS) expect(ICON_LABELS[k]).toBeTruthy();
    expect(ICON_KEYS.length).toBeGreaterThanOrEqual(40);
  });
});
