# Travocket — design

Date: 2026-12-10 · Status: approved by owner 2026-12-10

## Intent

One place on my iPhone for every trip ticket: bus tickets, Klook, KKday, Asoview,
KidZania and similar. Today they're spread across several apps and emails, so finding
the right QR at the gate means hunting. Travocket lists tickets by date and, on tap,
shows the QR itself, full screen, even with no signal.

The owner is the only person who shows tickets. Nobody else uses the app, and it never
needs to sync between phones.

## Goals

- Add a ticket with a title, start date, optional end date, optional time, provider, optional booking link,
  optional note and one or more QR screenshots.
- A list grouped by date, upcoming first, with today highlighted.
- Tap a ticket to see its QR full screen on a white background. With several QRs,
  swipe between them, each with an optional label ("Adult 1", "Child").
- Works fully offline once installed to the iPhone home screen.
- All data stays on the phone. Nothing is uploaded anywhere.
- A clear way to free the space: "Delete all" and "Clear past tickets" in settings.

## Non-goals

- Android, desktop layouts and cross-browser support beyond iOS Safari / home-screen PWA.
- Accounts, a backend, sync, sharing between phones, export or import.
- Opening a specific ticket inside the Klook, KKday or Asoview apps. No provider offers
  a link that goes to one ticket's QR. The booking link is only a secondary button.
- Storing PDFs. The owner takes a screenshot of the QR page instead.
- Reminders and notifications.

## Anti-goals (failure even if it "works")

- A QR that doesn't show at the gate because the phone is offline or the data was evicted.
- Any ticket data or screenshot leaving the phone, including through analytics or error reporting.
- Real ticket data, personal details or secrets committed to the repo. The repo goes
  public later.

## Constraints

- iOS Safari and home-screen PWA only. iOS gives web apps no way to set screen brightness.
  The QR view uses a pure white background, and the user raises brightness themselves.
- Keep the screen awake while a QR is open (Screen Wake Lock API), where iOS supports it.
  If it isn't available, do nothing.
- Storage is IndexedDB. Call `navigator.storage.persist()` after install so iOS doesn't
  evict data. Deleting the home-screen app on iPhone removes its storage, which is
  expected and fine.
- Hosted at `travocket.pages.dev` (Cloudflare Pages project `travocket`).

## Approaches considered

| Approach | Trade-off |
|---|---|
| A. Plain HTML/CSS/JS, no build | Smallest and no dependencies, but less structure if the app grows |
| **B. Vite + Svelte + PWA plugin (chosen)** | Tidier components and room to grow, at the cost of a build step and dependencies |
| C. React / Next.js | Rejected: built around servers, and this app has none |

The owner picked **B** for maintainability as the app grows.

## Decided how

- **Stack:** Vite, Svelte (current major, plain Svelte rather than SvelteKit, because
  there's no routing or server need), `vite-plugin-pwa` for the manifest and service
  worker (precache the app shell; the app makes no runtime network requests), and
  `idb-keyval` or raw IndexedDB for storage. TypeScript is the builder's call.
- **Screens:** ticket list, add/edit ticket, QR viewer, settings.
- **Images:** chosen through `<input type="file" accept="image/*">` (Photos picker on
  iOS) and stored as Blobs in IndexedDB. Downscale large screenshots on save only if
  it keeps the QR sharp. The builder decides the threshold, and QR legibility wins
  over size.
- **Past tickets:** tickets whose date is before today move to a collapsed "Past"
  section. Settings has "Clear past tickets" and "Delete all tickets", each confirmed.
- **Design:** run `/impeccable` for the visual design. The QR viewer is the most
  important screen: fast, uncluttered, nothing on top of the code.
- **Repo:** private GitHub repo `junrillg/travocket`. Before creating it, check that
  `gh auth status` shows `junrillg` as the active account. Run `/repo-presentation`
  once the app works: a logo (also used as the PWA/app icon), README and setup
  instructions.
- **Deploy:** Cloudflare Pages connected to the GitHub repo. Merging to `main` deploys
  production at `travocket.pages.dev`, and other branches get preview URLs. Build
  command `npm run build`, output folder `dist`.
- **Going public later:** keep the repo clean from day one. No real tickets in fixtures
  or screenshots, no secrets, demo data uses made-up bookings, and `.gitignore` covers
  env files.

- **Provider (my call):** free text with suggestions (Klook, KKday, Asoview, KidZania,
  Bus) through a `<datalist>`. No real company logos: the repo goes public, and using
  their branding needs permission. Providers get a plain text tag or initial instead.

## Owner decisions (from builder check)

- **Crop on save.** After picking a screenshot, the user drags a box around the code.
  The cropped copy is what gets stored and shown, and the original isn't kept. This also
  covers 1D barcodes and booking-number screens, because the crop is just an image
  region. The viewer shows the crop as large as fits, centred on white.
- **Date range.** Each ticket has a start date (required) and an optional end date. A
  ticket valid today is highlighted as "valid today". It's listed under its start date,
  with the range shown, and moves to Past only after its end date (or its start date
  if it has no end date).
- **Site stays open.** No Cloudflare Access. The server only ever serves the app shell,
  with no data.

## Left to the builder

- Folder layout, component split, state handling, tests (at minimum the storage layer
  and date grouping), exact downscale rules, icon sizes, and wording of empty states.
