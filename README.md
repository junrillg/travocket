<p align="center">
  <img src="public/favicon.svg" width="88" alt="Travocket logo: a ticket with a QR code tucked into a pocket">
</p>

<h1 align="center">Travocket</h1>

<p align="center"><b>Every trip booking's QR vouchers in one place on your iPhone, offline.</b></p>
<p align="center">Find today's booking at a glance and show its voucher QR full screen at the gate, with no signal.</p>

<p align="center">
  <a href="#run-locally">Run locally</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#deploy">Deploy</a>
</p>

<p align="center">
  <img src="assets/screenshot-list.png" width="240" alt="The December 2026 Trip in the light theme: the trip name and a gear button at the top, a search field, Upcoming and Past tabs with counts, then bookings grouped by day: two valid today, one marked Next up, then tomorrow and later dates, each with a coloured provider tile">
  &nbsp;
  <img src="assets/screenshot-list-dark.png" width="240" alt="The same trip in the dark theme, with a light sky-blue accent">
  &nbsp;
  <img src="assets/screenshot-qr.png" width="240" alt="Full-screen voucher QR code on white, with the booking title and Booking no. KL-48213 in the header, the voucher labelled Adult, an Open voucher link button, Adult and Child voucher chips and a 1 / 2 counter">
</p>
<p align="center">
  <img src="assets/screenshot-past.png" width="240" alt="The Past tab: a cancelled booking struck through, a booking marked Used, and one whose time is up asking Used it?">
  &nbsp;
  <img src="assets/screenshot-trips.png" width="240" alt="The Trips page: each trip with a calendar leaf for its first day, its dates and booking count, the current one marked On now and Viewing, then past trips, and a New trip button at the bottom">
</p>
<p align="center"><sub>The list in light and dark, the QR viewer, the Past tab and the Trips page, with made-up bookings.</sub></p>

## Why

Bus passes, attraction entries and activity bookings tend to live in several apps and emails, so
finding the right QR at the gate means hunting. Travocket keeps a screenshot of each voucher, cropped to
the QR code, in a date-ordered list on the phone itself.

## What it does

| | |
|---|---|
| **Trips** | Group bookings into trips, such as one per holiday. The app opens on the current trip. Tap the trip name to see every trip with its dates and booking count, on now and upcoming first; swipe a trip left to rename or delete it. A booking can move to another trip. Deleting a trip with bookings asks you to answer a small sum first. |
| **Date-ordered list** | Upcoming and Past tabs with search. Upcoming groups by day and highlights bookings valid today; Past groups by month. Swipe a booking left to mark it used, edit it or delete it. |
| **Used, cancelled, rebooked** | Once a booking's time is up and it isn't marked, it asks "Used it?". Mark it used from the swipe, or set Used, Cancelled or Rebooked in the form. A marked booking moves to Past. |
| **Full-screen QR** | One tap shows the code as large as it fits, centred on pure white, in light and dark mode. The screen stays awake while it's open, where iOS supports it. |
| **Several vouchers per booking** | Swipe between vouchers, or tap a voucher's button to jump straight to it. Each voucher can have a label such as "Adult" or "Child" (quick-pick labels, editable in Settings), and its own link that opens from the viewer. |
| **Crop on save** | Pick a screenshot, crop it to the code. Only the crop is stored. |
| **Booking details** | Title, provider, start date, optional end date and time, booking number, booking link and note. Times show 24-hour with the 12-hour time beside them, like 14:00 (2PM). |
| **Time zones** | A timed booking can carry its own time zone. Before the trip the list shows both times, like `14:00 (2PM) JST · 13:00 (1PM) PHT`; once the phone is in that zone it shows one. |
| **Calendar reminders** | Add a booking, or every upcoming one, to the iPhone Calendar with alerts: the day before at 20:00 and 2 hours before by default, changeable in Settings > Reminders. The calendar file is made on the phone. |
| **Provider icons** | Pick a booking platform (original monogram tiles in brand-like colours, no copied logos), a transport type, or your own name with one of ~45 travel icons and a colour. |
| **Light, dark or system** | Settings > Appearance. The choice stays on the phone; QR codes always show on white. |
| **Launch splash** | The bear on the app's light or dark ground while it opens from the Home Screen, then a short intro that never blocks a tap and is skipped when Reduce Motion is on. Launch images come from `node scripts/splash.mjs`. |
| **Free the space** | Settings has "Clear past bookings from all trips" and "Delete all bookings from all trips". |

It's built for iOS Safari and the Home Screen only. There are no accounts, no sync and no backend.

## Run locally

You need Node 24 (see [`.nvmrc`](.nvmrc); `nvm use` picks it up).

```sh
npm ci          # install exact dependencies
npm run dev     # dev server at http://localhost:5173
npm test        # unit tests (Vitest)
npm run check   # type-check (svelte-check + tsc)
npm run build   # production build into dist/
```

Open the dev server, tap **Add booking**, pick any image with a QR code and crop it. To try the
offline build, run `npx vite preview` after `npm run build` and open http://localhost:4173.

To use it on an iPhone, open the deployed site in Safari, then Share → **Add to Home Screen**.

## How it works

```mermaid
flowchart LR
  A[Screenshot from Photos] --> B[Crop to the code]
  B --> C[(IndexedDB on the phone)]
  C --> D[Date-ordered list]
  D --> E[Full-screen QR on white]
  SW[Service worker precache] -.-> D
```

A Vite + Svelte 5 + TypeScript single-page app. Bookings and trips, including the cropped images, are
stored in the `travocket-v2` IndexedDB database ([`src/lib/storage.ts`](src/lib/storage.ts)). Phones
that used Travocket before trips keep their bookings in the old `travocket` database until you
tap **Upgrade storage** (on the list, or in Settings). The upgrade copies every booking into the new
database, checks each one byte for byte, and only then switches over; if anything fails, the new copy
is deleted and the app stays on the old one. The old copy stays on the phone as a backup; the app never deletes it
([`src/lib/upgrade.ts`](src/lib/upgrade.ts)). `vite-plugin-pwa`
generates the manifest and a service worker that precaches the whole app, so it opens with no
network once installed ([`vite.config.ts`](vite.config.ts)). When it runs from the Home Screen it asks
iOS to keep its storage persistent.

Design notes live in [`PRODUCT.md`](PRODUCT.md), [`DESIGN.md`](DESIGN.md) and
[`docs/superpowers/specs`](docs/superpowers/specs).

## Privacy

- All data stays in IndexedDB on the phone. Nothing is uploaded anywhere: no analytics, no error
  reporting, no third-party fonts or CDNs.
- The Content-Security-Policy in [`public/_headers`](public/_headers) only allows the app's own origin.
- Deleting the app from the Home Screen removes its data, as does "Delete all bookings from all trips"
  in Settings, which also deletes every trip.
  There's no backup or export, so a deleted booking is gone.

## Deploy

Cloudflare Pages, connected to this repository:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable | `NODE_VERSION=24` |

`public/_headers` is copied into `dist/` and applies the security headers.

## License

[MIT](LICENSE). Line icons are from [Lucide](https://lucide.dev) (ISC licence), bundled with the app.
