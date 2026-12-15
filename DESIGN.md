# Design

Source of truth for values: the commented `:root` block in `src/app.css`. This file
records the direction and the reasons; it does not repeat the numbers.

## Direction

- **Mode:** Operate. The user completes a task (find a booking, show its voucher) under
  pressure. Scanability and native iOS expectations beat expression.
- **Scene:** a gate or bus door, outdoors, bright light, one hand. That picks a light
  theme with near-black ink and large type. Dark mode exists for night use, by colour
  tokens only. Settings > Appearance offers System (default), Light and Dark.
- **Theming mechanism:** every themed colour token is `light-dark(light, dark)` in one `:root`
  block; `color-scheme` picks the half. `public/theme.js` (external, the CSP forbids inline
  scripts) runs in `<head>` before paint, reads `localStorage['travocket-theme']`, sets
  `data-theme` only when Light or Dark is pinned, and points both `theme-color` metas at that
  theme's ground. Settings calls `window.travocketTheme.set()`.
- **Colour strategy:** Restrained. Cool neutrals, one sky-blue action accent (`#0369a1` light,
  `#5cb8f5` dark; >= 5.6:1 on every ground, on-accent text >= 5.9:1). The light logo blue
  `#8fd3f4` is for the logo, splash and illustrations only, never text, and one green reserved
  only for "valid today". Red only for destructive actions. The green never appears on
  buttons or provider tiles, so "today" can't be mistaken for "tap here".
- **Provider tiles:** the one place colour is plentiful, and it is contained in 40px rounded
  squares (28px in the QR header). Brand presets: fixed brand-like ground with initials;
  transport: action-blue ground, white Lucide line icon; custom: user icon + palette ground. The
  glyph is white or ink, whichever contrasts more; every preset and swatch is >= 4.5:1
  (unit-tested). Registry: `src/lib/providers.ts`; icons: `src/lib/icons.ts`.
- **Type:** the iOS system face, iOS-like sizes (17px body, 34px large title). Titles
  in the list are 20px so a booking is readable at arm's length. Tabular numerals so
  dates and times line up.
- **Shape:** soft rounded rows (20px) and controls (12px), a light two-layer shadow for
  raised surfaces. No cards inside cards.

## Screen notes for later tasks

- **List:** header is the trip name (tap: the Trips page) plus a round gear button for Settings. Below it a
  search field (title and provider) and two underline tabs, Upcoming and Past, each with a
  count pill. Upcoming groups by day ("Today" / "Tomorrow" carry the date beside them in muted
  text); Past groups by month, newest first, with titles and tiles stepped back. A booking valid
  today gets a `--color-today-soft` card and a solid `--color-today` "Valid today" badge (text,
  not colour alone). Add booking is docked at the bottom, inside thumb reach. Any status (used,
  cancelled, rebooked) moves a booking to Past whatever its date.
- **Status:** an unmarked booking whose time is up (last day over, or last day and start time
  passed) shows an amber `--color-check` "Time's up · Used it?" pill. Used is a `--color-today`
  pill with a check; Cancelled and Rebooked are neutral pills with the title struck through.
- **Trips page:** large title "Trips", a Bookings back link, sections "On now and upcoming" and
  "Past trips". Each row leads with a calendar leaf (month over day of the first booking;
  luggage icon when empty), then name, dates · count, "On now" (today green) and "Viewing"
  (accent soft) pills. Swipe for Rename / Delete. New trip is docked at the bottom.
- **QR viewer:** `--color-qr-bg` (pure white) in both themes, full bleed with
  `position: fixed; inset: 0`, crop centred as large as fits, label and close button
  outside the code area, clear of `--safe-*` insets.
- **List rows:** provider tile at the left, then title, provider · time · range, badges, and a
  chevron. The whole card opens the voucher. Swiping it left reveals Used / Undo (today green /
  neutral), Edit (accent) and Delete (danger, confirmed) behind it, like iOS Mail (`SwipeRow`); tabbing into those buttons slides the card aside
  for keyboard users.
- **Form:** inputs at `--text-md` (avoids iOS focus zoom), `--tap-min` height,
  `--color-border-strong` outlines. Save button `--tap-primary` tall, near the bottom.
  Provider is a radio-tile picker grouped Booking platforms / Transport / Custom; the selected
  tile gets an accent border, `--color-accent-soft` ground and a check badge (not colour
  alone). Custom reveals name, a 44px icon grid (selected icon fills with the chosen colour)
  and round colour swatches (selected shows a check and an ink ring).
- **Settings:** Appearance is a segmented control of real radios; the selected segment is
  raised (`--color-thumb`, shadow, bold). Destructive actions in `--color-danger`, each confirmed.

## Not decided

- Dynamic Type support (`font: -apple-system-body`) was skipped to keep layout predictable.
