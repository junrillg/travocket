<p align="center">
  <img src="public/favicon.svg" width="88" alt="Travocket logo: a ticket with a QR code tucked into a pocket">
</p>

<h1 align="center">Travocket</h1>

<p align="center"><b>Every trip ticket's QR code in one place on your iPhone, offline.</b></p>
<p align="center">Find today's ticket at a glance and show its QR full screen at the gate, with no signal.</p>

<p align="center">
  <a href="#run-locally">Run locally</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#deploy">Deploy</a>
</p>

<p align="center">
  <img src="assets/screenshot-list.png" width="240" alt="Ticket list in the sky-blue light theme, grouped by date, with two tickets highlighted as valid today and a coloured provider tile on each">
  &nbsp;
  <img src="assets/screenshot-list-dark.png" width="240" alt="The same ticket list in the dark theme, with a light sky-blue accent">
  &nbsp;
  <img src="assets/screenshot-qr.png" width="240" alt="Full-screen QR code on white with the provider tile in the header, labelled Adult 1, with Adult 1 and Child code buttons below and a 1 / 2 counter">
</p>
<p align="center"><sub>The list in light and dark, and the QR viewer, running the production build with made-up tickets.</sub></p>

## Why

Bus tickets, attraction passes and activity bookings tend to live in several apps and emails, so
finding the right QR at the gate means hunting. Travocket keeps a screenshot of each code, cropped to
the code, in a date-ordered list on the phone itself.

## What it does

| | |
|---|---|
| **Date-ordered list** | Tickets grouped by date, upcoming first. Tickets valid today are highlighted. Past tickets collapse into their own section. |
| **Full-screen QR** | One tap shows the code as large as it fits, centred on pure white, in light and dark mode. The screen stays awake while it's open, where iOS supports it. |
| **Several codes per ticket** | Swipe between codes, or tap a code's button to jump straight to it. Each code can have a label such as "Adult 1" or "Child". |
| **Crop on save** | Pick a screenshot, crop it to the code. Only the crop is stored. |
| **Ticket details** | Title, provider, start date, optional end date and time, optional booking link and note. |
| **Provider icons** | Pick a booking platform (original monogram tiles in brand-like colours, no copied logos), a transport type, or your own name with one of ~45 travel icons and a colour. |
| **Light, dark or system** | Settings > Appearance. The choice stays on the phone; QR codes always show on white. |
| **Free the space** | Settings has "Clear past tickets" and "Delete all tickets". |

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

Open the dev server, tap **Add ticket**, pick any image with a QR code and crop it. To try the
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

A Vite + Svelte 5 + TypeScript single-page app. Tickets, including the cropped images, are stored in
IndexedDB through `idb-keyval` ([`src/lib/storage.ts`](src/lib/storage.ts)). `vite-plugin-pwa`
generates the manifest and a service worker that precaches the whole app, so it opens with no
network once installed ([`vite.config.ts`](vite.config.ts)). When it runs from the Home Screen it asks
iOS to keep its storage persistent.

Design notes live in [`PRODUCT.md`](PRODUCT.md), [`DESIGN.md`](DESIGN.md) and
[`docs/superpowers/specs`](docs/superpowers/specs).

## Privacy

- All data stays in IndexedDB on the phone. Nothing is uploaded anywhere: no analytics, no error
  reporting, no third-party fonts or CDNs.
- The Content-Security-Policy in [`public/_headers`](public/_headers) only allows the app's own origin.
- Deleting the app from the Home Screen removes its data, as does "Delete all tickets" in Settings.
  There's no backup or export, so a deleted ticket is gone.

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
