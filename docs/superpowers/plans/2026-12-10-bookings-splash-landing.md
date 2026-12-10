# Bookings, splash and desktop landing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Travocket generic (Booking > Vouchers), give each voucher its own link and quick labels, add a "Next" marker, a launch splash, and a desktop landing page.

**Architecture:** Svelte 5 single-page app. New data fields are optional additions to the existing IndexedDB record, so stored data loads unchanged. Pure logic lives in `src/lib/*` with Vitest tests. UI changes stay in the existing components. The landing page is a new component that `src/main.ts` mounts instead of `App` when the window is wide.

**Tech Stack:** Vite, Svelte 5 runes, TypeScript, vite-plugin-pwa, idb-keyval, Vitest (`TZ=Asia/Tokyo`, fake-indexeddb), headless Chromium for image generation.

**Spec:** `docs/superpowers/specs/2026-12-10-bookings-splash-landing-design.md`

## Phases (each merges to `main` and deploys on its own)

- Phase 1, bookings and vouchers: Tasks 1–5
- Phase 2, splash: Task 6
- Phase 3, desktop landing: Task 7

## Global Constraints

- Words the user sees:
  - The entry is a **Booking** and each code is a **Voucher** (Klook's words): "Add booking", "Edit booking", "Delete booking", "Bookings" (list title), "No bookings yet", "Vouchers" (form section), "Add voucher" (form button that adds a code), "Clear past bookings", "Delete all bookings", "This booking is no longer on this phone."
  - The viewer's per-voucher link button reads exactly `Open voucher link ↗`.
- Storage compatibility:
  - Keep the IndexedDB name `travocket`, the store `tickets` and the record shape.
  - New fields are optional: `Code.link?: string` and `Ticket.ref?: string`.
  - Internal TS names (`Ticket`, `Code`, `TicketForm` and so on) may stay.
- Links:
  - Every link goes through `safeLink` from `src/lib/ticket.ts` (http and https only).
  - Links open with `target="_blank" rel="noopener noreferrer"`.
- CSP stays as in `public/_headers`. No inline scripts, no runtime network fetches, no external fonts or CDNs.
- The QR viewer is always pure white (`--color-qr-*` tokens).
- Brand colours:
  - The action colour is `--color-accent` (light `#0369a1`, dark `#5cb8f5`).
  - The logo light blue `#8fd3f4` is decoration only, never text.
  - Ink is `#0b2540`, and the light ground is `#f2f9fe`.
- Made-up data only in tests and screenshots. Never add AI attribution or Co-Authored-By lines to commits.
- Only one Node-heavy process at a time (vitest, build, vite preview, Chromium scripts).
- Commands:
  - `npm test` (Vitest)
  - `npm run check` (svelte-check plus tsc)
  - `npm run build`

## Review Focus

1. **A voucher link that is not http or https,** e.g. `klook://…` or `javascript:`. The form should reject it with a clear message naming the voucher, and the viewer should never render it.
2. **A booking with old records** that have no `link`, `ref` or labels. It should open, edit and save without errors, and nothing new should show.
3. **A multi-day booking that started yesterday and has a time today.** It should be able to get the "Next" marker even though it is listed under its start date.
4. **A corrupt or hand-edited `travocket-labels` value in localStorage** (non-JSON, non-array, or huge). The app should fall back to the defaults and not crash.
5. **Resizing a desktop window across 768px.** It should switch between landing and app without a reload or console errors.

---

### Task 1: Data fields and validation

**Files:**
- Modify: `src/lib/types.ts`
- Modify: `src/lib/ticket.ts` (`validateTicket`)
- Test: `src/lib/ticket.test.ts`, `src/lib/storage.test.ts`

**Interfaces:**
- Produces:
  - `interface Code { id: string; label?: string; link?: string; image: Blob }`
  - `Ticket.ref?: string` (booking number)
  - `validateTicket` also returns `Voucher ${i + 1} link must start with http:// or https://` for each code whose `link` fails `safeLink` (1-based index).

- [ ] **Step 1: Write failing tests**
  - In `ticket.test.ts`, test `rejects a non-http ticket link, naming the voucher`. Use a ticket with codes `[{link:'https://ok.example'}, {link:'klook://x'}]`. `validateTicket` should contain `'Voucher 2 link must start with http:// or https://'` and no message for ticket 1.
  - In `ticket.test.ts`, test `accepts codes without links and a booking number`. Validation should return `[]`.
  - In `storage.test.ts`, test `round-trips code link and booking ref`. Save a ticket with `ref: 'KL-123'` and `codes[0].link`, and `getTicket` should return both unchanged.
  - In `storage.test.ts`, test `loads a record saved without link/ref`. It should load with `ref` and `link` undefined.
- [ ] **Step 2: Run** `npm test -- src/lib/ticket.test.ts src/lib/storage.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Add the type fields and the validation message. Check that storage passes the `link` field through `image` conversion (read `storage.ts`, where codes are mapped to `{buf,type}`). Keep `link` on each mapped code.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** with `feat: voucher links and booking number in the data model`.

### Task 2: Quick labels store and "Next" logic

**Files:**
- Create: `src/lib/labels.ts`, `src/lib/labels.test.ts`
- Modify: `src/lib/dates.ts`, `src/lib/dates.test.ts`

**Interfaces:**
- Produces:
  - `DEFAULT_LABELS = ['Papa', 'Mama', 'Daughter 1', 'Daughter 2']`
  - `loadLabels(storage?: Pick<Storage,'getItem'>): string[]`
  - `saveLabels(list: string[], storage?: Pick<Storage,'setItem'>): string[]`, which returns the cleaned list it saved.
  - The storage key is `travocket-labels`, and the default storage is `localStorage`.
  - Cleaning trims each label, drops empty ones, removes case-insensitive duplicates (the first wins), caps each label at 24 characters and caps the list at 12.
  - `nextBookingId(tickets: Ticket[], today: string, nowHHMM: string): string | undefined`. Among bookings valid today (`isValidToday`) with `time >= nowHHMM`, it returns the id with the earliest time, and `createdAt` breaks ties. Bookings without a time are ignored.
  - `nowHHMM(d?: Date): string`, the local `HH:MM`.

- [ ] **Step 1: Write failing tests**
  - `loadLabels` returns `DEFAULT_LABELS` when the key is missing, when its value is `'not json'`, and when its value is `'{"a":1}'`.
  - `saveLabels([' Papa ','papa','', 'X'.repeat(30)])` returns `['Papa', 'X'.repeat(24)]`. A following `loadLabels` returns the same list.
  - `nextBookingId`:
    - A booking at 10:00 and one at 14:30, with now 12:00, gives the 14:30 one.
    - With now 15:00, it gives `undefined`.
    - A multi-day booking with start yesterday, end tomorrow and time 13:00, with now 12:00, gives its id.
    - A booking with no time gives `undefined`.
    - Exactly equal time (now 14:30) gives that booking.
- [ ] **Step 2: Run** `npm test -- src/lib/labels.test.ts src/lib/dates.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** in the files above.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** with `feat: quick labels store and next booking logic`.

### Task 3: Booking/Voucher wording across the app

**Files:**
- Modify: `src/components/TicketList.svelte`, `TicketForm.svelte`, `QrViewer.svelte`, `Settings.svelte`, `README.md`, `PRODUCT.md`

**Interfaces:**
- Consumes: none.
- Produces: the copy in Global Constraints. In the viewer:
  - The picker `aria-label` is `"Vouchers"`.
  - A label-less chip reads `Voucher ${i + 1}`.
  - The missing state reads `This booking is no longer on this phone.`

- [ ] **Step 1: Update** every visible string and aria label that names the entry to "booking", and each code to "voucher". Examples:
  - List: the title becomes "Bookings", the empty state "No bookings yet", the error "Could not load your bookings.", and the button "Add booking".
  - Form: the heading becomes "Add booking"/"Edit booking", "Delete booking", and the section "Vouchers" with "Add voucher". Per-code aria labels change from "code N" to "voucher N", and the error "Add at least one voucher" (also update `validateTicket`'s message and its test).
  - Settings: the section "Bookings", "Clear past bookings" and "Delete all bookings". The confirm and status strings change the same way, and "QR codes always show on white" stays.
  - README and PRODUCT: the same words, and the feature table describes per-voucher links and quick labels.
- [ ] **Step 2: Run** `npm run check && npm test`. Expected: 0 errors, all tests pass, with test expectations updated where they assert old copy.
- [ ] **Step 3: Commit** with `feat: call entries bookings and codes vouchers`.

### Task 4: Form — voucher link, quick labels, booking number

**Files:**
- Modify: `src/components/TicketForm.svelte`, `src/components/Settings.svelte`

**Interfaces:**
- Consumes:
  - `loadLabels`/`saveLabels`/`DEFAULT_LABELS` (Task 2)
  - `Code.link`, `Ticket.ref` (Task 1)
- Produces:
  - `CodeRow` gains `link: string`.
  - The saved code includes `link: opt(r.link)`, and the saved ticket includes `ref: opt(ref)`.

- [ ] **Step 1: Voucher rows.** Under each row's label input, add an `<input type="url" inputmode="url" placeholder="Voucher link (optional)" aria-label="Link for voucher N">`.
- [ ] **Step 2: Quick label chips.**
  - Below each label input, show one button per `loadLabels()` entry, plus the row's current label.
  - Tapping a button fills that row's label.
  - Use `aria-pressed` when it equals the current label.
  - Chips scroll horizontally if there are too many, and touch targets are at least `--tap-min`.
- [ ] **Step 3: Booking number.**
  - Add an optional text field, label "Booking number", placed after Provider.
  - Use `autocapitalize="characters"` and `spellcheck="false"`.
  - Rename the existing link field's label to "Booking link".
- [ ] **Step 4: Settings label editor.**
  - Add a section "Quick labels" with a textarea, one label per line, prefilled from `loadLabels()`.
  - Add a "Save labels" button that calls `saveLabels` and shows the cleaned result plus the status "Labels saved".
  - Add a "Reset" button that restores `DEFAULT_LABELS`.
- [ ] **Step 5: Verify.**
  - Run `npm run check && npm test`. Expected: green.
  - In a headless or browser check, add a booking with 2 vouchers, label one with the Papa chip, give one a link, set a booking number, save, edit again, and confirm everything persisted.
- [ ] **Step 6: Commit** with `feat: per-voucher links, quick labels and booking number in the form`.

### Task 5: Viewer link button, booking number, "Next" marker

**Files:**
- Modify: `src/components/QrViewer.svelte`, `src/components/TicketList.svelte`

**Interfaces:**
- Consumes:
  - `nextBookingId`, `nowHHMM` (Task 2)
  - `Code.link`, `Ticket.ref` (Task 1)
- Produces: none.

- [ ] **Step 1: Viewer.**
  - `Slide` gains `link?: string` (= `safeLink(c.link)`).
  - Under the figcaption label of each slide, when `link` is set, render a separate `<a class="voucher-link" href={link} target="_blank" rel="noopener noreferrer">Open voucher link ↗</a>`. Style it as an outlined pill in `--color-qr-ink`, at least `--tap-min` tall. It is never part of the label element.
  - The footer "Open booking" link shows only when the **current** slide has no `link`. Rename its text to "Open booking ↗".
  - If `ticket.ref` is set, show it in the header under the title as small selectable text, prefixed "Booking no.".
- [ ] **Step 2: List "Next".**
  - In `TicketList.svelte`, compute `nextId = nextBookingId(tickets, today, nowHHMM())` in the same derived block as `today`.
  - The row with that id gets a `Next` badge styled with `--color-accent` (outline or soft ground, not green), placed beside its time.
- [ ] **Step 3: Verify.**
  - Run `npm run check && npm test`.
  - Then run a headless check on `vite preview`, seeding IndexedDB `travocket`/`tickets` with made-up data:
    - The voucher with a link shows the button. The one without a link shows "Open booking ↗" (the booking has a link) and no voucher button.
    - The booking number is shown.
    - A booking today at a future time shows `Next`.
  - Screenshot the viewer and the list and Read them.
- [ ] **Step 4: Commit** with `feat: open voucher link button, booking number and next marker`.
- [ ] **Step 5: Phase 1 ships.**
  - The controller retakes the README screenshots. The QR shot shows the label plus the "Open voucher link ↗" button.
  - Merge to `main`, push, and verify `https://travocket.pages.dev` serves the new build.

### Task 6: Splash — iOS launch images and intro

**Files:**
- Create: `public/splash/*.png` (generated), `scripts/splash.mjs` (generator, committed), `src/components/Intro.svelte`
- Modify: `index.html`, `src/App.svelte`, `README.md` (a mention), `vite.config.ts` (only if needed so `public/splash` is not precached; launch images are only needed at install, and they are about 2 MB in total)

**Interfaces:**
- Consumes: the bear mark in `public/favicon.svg`.
- Produces: none.

- [ ] **Step 1: Generator** `scripts/splash.mjs`.
  - Renders with headless Chromium (playwright-core). The path is the env var `PLAYWRIGHT_CORE`, or a resolved `playwright-core`. Document in the script header how to run it.
  - Each image is a full-bleed portrait PNG.
  - The ground is `#f2f9fe` (light) or `#0b0f15` (dark).
  - The bear mark (`public/favicon.svg`) is centred at 28% of the width, with "Travocket" below it in the system font. The text colour is `#0b2540` on light and `#eef2f7` on dark.
  - Sizes are portrait device pixels for these CSS sizes and DPRs: 430×932@3, 393×852@3, 428×926@3, 390×844@3, 414×896@3, 375×812@3, 414×896@2, 375×667@2, 320×568@2, 440×956@3, 402×874@3.
  - Output files are `public/splash/{light|dark}-{w}x{h}@{dpr}.png`.
- [ ] **Step 2: `index.html`.**
  - Add one `<link rel="apple-touch-startup-image">` per file.
  - The media query has the form `(device-width: Wpx) and (device-height: Hpx) and (-webkit-device-pixel-ratio: D) and (orientation: portrait) and (prefers-color-scheme: light|dark)`.
- [ ] **Step 3: `Intro.svelte`.**
  - A fixed overlay with `pointer-events: none` over the app on first mount.
  - The bear mark scales from 0.9 to 1 and the ticket element slides up into the backpack. After about 600ms, the overlay fades to transparent over 250ms and unmounts.
  - It is not rendered at all under `prefers-reduced-motion: reduce`.
  - It renders only once per page load, not on view changes.
  - Mount it from `App.svelte`. Taps reach the list underneath at all times.
- [ ] **Step 4: Verify.**
  - Run `npm run check && npm test && npm run build`.
  - In a headless check, the intro element exists and is gone after 1s. With `reducedMotion: 'reduce'` it never appears.
  - A click on a booking row during the intro opens the viewer.
  - Read two of the generated PNGs, one light and one dark.
- [ ] **Step 5: Commit** with `feat: launch images and intro splash`. Merge to `main`, push, and verify that the live `index.html` has the startup-image links.

### Task 7: Desktop landing page

**Files:**
- Create: `src/lib/surface.ts`, `src/lib/surface.test.ts`, `src/Landing.svelte`, `src/landing/*.svg` (original illustrations), `public/landing-qr.svg` (generated, committed), `scripts/landing-qr.mjs`
- Modify: `src/main.ts`

**Interfaces:**
- Produces:
  - `chooseSurface(opts: { width: number; standalone: boolean }): 'app' | 'landing'`. It returns `'app'` when `standalone` is true or `width <= 768`, and `'landing'` otherwise.
  - `main.ts` mounts `App` or `Landing` from `chooseSurface({ width: innerWidth, standalone: matchMedia('(display-mode: standalone)').matches })`.
  - On a `matchMedia('(max-width: 768px)')` change, it unmounts the current surface and mounts the other (Svelte `unmount`).

- [ ] **Step 1: Failing tests** in `surface.test.ts`:
  - `{width:1280, standalone:false}` gives `'landing'`.
  - `{width:768, standalone:false}` gives `'app'`.
  - `{width:769, standalone:false}` gives `'landing'`.
  - `{width:1280, standalone:true}` gives `'app'`.
- [ ] **Step 2: Run** `npm test -- src/lib/surface.test.ts`. Expected: FAIL. Then implement and run again. Expected: PASS.
- [ ] **Step 3: QR asset.**
  - `scripts/landing-qr.mjs` uses the `qrcode` package as a devDependency (`npm i -D qrcode`) to write `public/landing-qr.svg` for `https://travocket.pages.dev`, dark modules `#0b2540` on white.
  - Commit the SVG. There is no runtime QR library.
- [ ] **Step 4: Landing.svelte**, designed through `/impeccable` and DESIGN.md. Persuade mode, light ground `#f2f9fe`, ink `#0b2540`, CTA in `--color-accent`. Sections, top to bottom:
  1. **Hero.** The bear mark, "Travocket", and the tagline "Every booking's vouchers, offline on your iPhone." On the right is a phone frame (an original SVG) holding `assets/screenshot-list.png`. Import it via Vite so it is fingerprinted and precached.
  2. **How it works.** Three steps with original SVG illustrations: Screenshot your voucher, Crop to the QR, Show it at the gate.
  3. **One booking, the whole family.** A second phone frame with the QR viewer screenshot, plus copy about per-person vouchers, labels and per-voucher links.
  4. **Privacy.** "Everything stays on your phone. No account, no upload, no tracking." with a small lock illustration.
  5. **Get it on your iPhone.** `public/landing-qr.svg`, plus the steps "Open in Safari → Share → Add to Home Screen". The note "Made for iPhone. Narrow this window to try the app here."
  6. **Footer.** A GitHub link (`https://github.com/junrillg/travocket`) and the MIT licence.
  - The illustrations use the palette only: `#8fd3f4`, `#0369a1`, `#0b2540`, white, and the accent `#ffc857`. They are original, with no third-party logos or characters, and no invented stats, reviews or testimonials.
- [ ] **Step 5: Verify.**
  - Run `npm run check && npm test && npm run build`.
  - Headless at 1440×900 and at 390×844:
    - The landing page shows at 1440 and the app at 390.
    - Resizing a 1440 page to 700 switches to the app without a reload.
  - Screenshot the landing page full-page at 1440 and at 1024, and Read the shots. Fix anything clipped or overlapping in one pass.
- [ ] **Step 6: Commit** with `feat: desktop landing page`. Merge to `main`, push, and verify the live site at desktop width shows the landing page.
