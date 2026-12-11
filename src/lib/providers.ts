import type { Booking } from './types';

/**
 * Provider presets and the custom-provider choices.
 *
 * Booking platforms show an ORIGINAL monogram tile: a rounded square with short
 * letters on a brand-like colour. No real logo, logo shape or wordmark is copied.
 * Transport presets and custom providers show a line icon (Lucide, ISC) on a tile.
 *
 * Every tile is a solid rounded square, the same in both themes. The glyph colour (white or
 * ink) is chosen by contrast, and every preset and swatch reaches >= 4.5:1 (tested).
 * Green grounds are avoided: green means "valid today" in this app.
 */

/** Icon keys a custom provider can pick, in picker order. Rendered by src/lib/icons.ts. */
export const ICON_KEYS = [
  'ticket', 'plane', 'train', 'tram', 'bus', 'ship', 'sailboat', 'car', 'taxi', 'bike',
  'cable-car', 'hotel', 'bed', 'tent', 'mountain', 'ski', 'beach', 'palm', 'waves', 'theme-park',
  'museum', 'castle', 'camera', 'binoculars', 'food', 'coffee', 'music', 'theatre', 'stadium',
  'map-pin', 'globe', 'luggage', 'backpack', 'passport', 'calendar', 'star', 'heart', 'gift', 'shopping',
  'sun', 'snowflake', 'aquarium', 'zoo', 'kids',
] as const;
export type IconKey = (typeof ICON_KEYS)[number];

/** Human names for the icon picker (screen readers read these). */
export const ICON_LABELS: Record<IconKey, string> = {
  ticket: 'Ticket', plane: 'Plane', train: 'Train', tram: 'Tram', bus: 'Bus', ship: 'Ship',
  sailboat: 'Sailboat', car: 'Car', taxi: 'Taxi', bike: 'Bike', 'cable-car': 'Cable car',
  hotel: 'Hotel', bed: 'Bed', tent: 'Camping', mountain: 'Mountain', ski: 'Snow mountain',
  beach: 'Beach umbrella', palm: 'Palm tree', waves: 'Water', 'theme-park': 'Theme park',
  museum: 'Museum', castle: 'Castle', camera: 'Camera',
  binoculars: 'Sightseeing', food: 'Food', coffee: 'Coffee', music: 'Music', theatre: 'Theatre',
  stadium: 'Sports', 'map-pin': 'Place', globe: 'Globe', luggage: 'Luggage', backpack: 'Backpack',
  passport: 'Passport or ID', calendar: 'Calendar', star: 'Star', heart: 'Heart', gift: 'Gift',
  shopping: 'Shopping', sun: 'Sun', snowflake: 'Snow', aquarium: 'Aquarium', zoo: 'Zoo', kids: 'Kids',
};

export interface Swatch { key: string; label: string; bg: string }

/** Custom tile backgrounds (Settings-independent: the same in both themes). */
export const SWATCHES: readonly Swatch[] = [
  { key: 'sky', label: 'Sky blue', bg: '#0369a1' }, // the app accent; white glyph 5.9:1
  { key: 'purple', label: 'Purple', bg: '#6a35d0' },
  { key: 'indigo', label: 'Indigo', bg: '#3730a3' },
  { key: 'blue', label: 'Blue', bg: '#1d4ed8' },
  { key: 'teal', label: 'Teal', bg: '#0f766e' },
  { key: 'amber', label: 'Amber', bg: '#b45309' },
  { key: 'red', label: 'Red', bg: '#b91c1c' },
  { key: 'pink', label: 'Pink', bg: '#be185d' },
  { key: 'plum', label: 'Plum', bg: '#86198f' },
  { key: 'brown', label: 'Brown', bg: '#7c4a1e' },
  { key: 'slate', label: 'Slate', bg: '#475569' },
];
export const DEFAULT_SWATCH = 'sky';
/** Transport tiles: the app's action blue, fixed in both themes. */
const ACCENT_TILE = '#0369a1';

const WHITE = '#ffffff';
const INK = '#0d1726'; // --color-ink (light)

const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio of two #rrggbb colours. */
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** White or ink, whichever reads better on `bg`. */
export const glyphOn = (bg: string): string => (contrast(WHITE, bg) >= contrast(INK, bg) ? WHITE : INK);

export type Preset =
  | { kind: 'brand'; name: string; mark: string; bg: string }
  | { kind: 'icon'; name: string; icon: IconKey; bg: string };

const brand = (name: string, mark: string, bg: string): Preset => ({ kind: 'brand', name, mark, bg });
const transport = (name: string, icon: IconKey): Preset => ({ kind: 'icon', name, icon, bg: ACCENT_TILE });

// Brand-like grounds; the glyph colour is picked by glyphOn (ratio shown). Letters only, no logos.
export const PROVIDER_PRESETS: readonly Preset[] = [
  brand('Klook', 'KL', '#ff5b00'),        // ink 5.8:1
  brand('KKday', 'KK', '#26bec9'),        // ink 8.0:1
  brand('Trip.com', 'Tr', '#2a6fdb'),     // white 4.8:1
  brand('Agoda', 'Ag', '#9d174d'),        // white 7.9:1
  brand('Booking.com', 'Bk', '#003580'),  // white 11.5:1
  brand('Expedia', 'Ex', '#fddb32'),      // ink 13.2:1
  brand('GetYourGuide', 'GY', '#ff5533'), // ink 5.7:1
  brand('Viator', 'Vi', '#186b6d'),       // white 6.2:1
  brand('Asoview', 'As', '#c2185b'),      // white 5.9:1
  brand('KidZania', 'KZ', '#a21caf'),     // white 6.3:1
  brand('Airbnb', 'Ab', '#ff385c'),       // ink 5.1:1
  brand('Hotels.com', 'Hc', '#d32f2f'),   // white 5.0:1
  transport('Bus', 'bus'),
  transport('Train', 'train'),
  transport('Flight', 'plane'),
  transport('Ferry', 'ship'),
];
export const BOOKING_PRESETS = PROVIDER_PRESETS.filter((p) => p.kind === 'brand');
export const TRANSPORT_PRESETS = PROVIDER_PRESETS.filter((p) => p.kind === 'icon');

export const findPreset = (name: string): Preset | undefined => {
  const n = name.trim().toLowerCase();
  return n ? PROVIDER_PRESETS.find((p) => p.name.toLowerCase() === n) : undefined;
};

export type ResolvedProvider =
  | { kind: 'brand'; label: string; mark: string; bg: string; fg: string }
  /** bg/fg undefined = neutral tile drawn from theme tokens (old free-text providers). */
  | { kind: 'icon'; label: string; icon: IconKey; bg?: string; fg?: string };

const isIconKey = (k?: string): k is IconKey => (ICON_KEYS as readonly string[]).includes(k ?? '');

/**
 * What tile to draw for a booking's provider. A preset name wins (case-insensitive) with its
 * fixed colour; otherwise the custom icon and swatch; an unknown icon key falls back to the
 * ticket icon, and a booking with neither (an old free-text provider) gets a neutral ticket
 * tile. No migration needed.
 */
export function resolveProvider(t: Pick<Booking, 'provider' | 'providerIcon' | 'providerColor'>): ResolvedProvider {
  const label = t.provider.trim();
  const preset = findPreset(label);
  if (preset) {
    const base = { label: preset.name, bg: preset.bg, fg: glyphOn(preset.bg) };
    return preset.kind === 'brand' ? { kind: 'brand', mark: preset.mark, ...base } : { kind: 'icon', icon: preset.icon, ...base };
  }
  const custom = t.providerIcon !== undefined || t.providerColor !== undefined;
  const bg = SWATCHES.find((s) => s.key === t.providerColor)?.bg
    ?? (custom ? SWATCHES.find((s) => s.key === DEFAULT_SWATCH)!.bg : undefined);
  return { kind: 'icon', label, icon: isIconKey(t.providerIcon) ? t.providerIcon : 'ticket', bg, fg: bg && glyphOn(bg) };
}
