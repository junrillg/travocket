# Travocket Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline iPhone PWA at `travocket.pages.dev` that stores cropped QR screenshots of trip tickets on the phone and shows them full screen, grouped by date.

**Architecture:** A single-page Svelte app with no router: `App.svelte` switches between four views (list, form, viewer, settings) through one `view` state value. Pure logic lives in `src/lib/` (dates, ticket validation, image sizing, storage) and is unit-tested. Everything is stored in IndexedDB through `idb-keyval`, with images kept as Blobs. `vite-plugin-pwa` precaches the shell, and the app makes no network requests at runtime.

**Tech Stack:** Vite, Svelte 5 + TypeScript (`svelte-ts` template), `vite-plugin-pwa`, `idb-keyval`, Vitest + `fake-indexeddb` (dev only). Node 24 (local is v24.18.0).

**Spec:** `docs/superpowers/specs/2026-12-10-travocket-design.md`

## Global Constraints

- Target: iOS Safari and home-screen PWA only. No Android or desktop work.
- "All data stays on the phone. Nothing is uploaded anywhere." No analytics, no error reporting, no fonts or CDNs from other hosts, and no runtime `fetch` calls.
- "Real ticket data, personal details or secrets committed to the repo" is a failure. Fixtures and screenshots use made-up bookings. `.gitignore` covers `.env*`.
- No real company logos. Providers show as a plain text tag.
- QR view: pure white background, nothing drawn on top of the code, the crop shown as large as fits and centred.
- Keep the screen awake while a QR is open (Screen Wake Lock). Do nothing if it's unsupported.
- Call `navigator.storage.persist()` after install.
- Crop on save. Store only the crop and never keep the original.
- Date range: start date required, end date optional. A ticket moves to Past only after its end date (or its start date if it has no end date).
- GitHub: private repo `junrillg/travocket`. Run `gh auth status` and `gh auth switch --user junrillg` before any repo creation or push. No `Co-Authored-By` trailers.
- Cloudflare Pages project `travocket`: build command `npm run build`, output `dist`, production branch `main`.
- Only one Node-heavy process (build or test) at a time.
- Dates are stored as local `YYYY-MM-DD` strings and times as `HH:MM`. Never derive "today" from `toISOString()`.

## Review Focus

1. **Timezone:** the user is in Japan (UTC+9). At 00:30 local time, "today" must be the local date, not yesterday's UTC date. Covered by a `todayISO` test run under `TZ=Asia/Tokyo` (Task 2).
2. **Booking link:** a pasted `javascript:` or other non-http link must be rejected, so tapping the link button can't run script. Covered by a `validateTicket` test (Task 3).
3. **End date before start date:** rejected with a clear message rather than the ticket silently vanishing into Past. Covered in Task 3.
4. **Huge full-screen screenshot left uncropped** (1290×2796): it must still save. Covered by a `fitSize` test that downscales only past the cap and never upscales (Task 5).
5. **Image the browser can't decode** (corrupt or unsupported file): the form shows an error and stays usable, and nothing is saved. Covered by a `loadImage` rejection test (Task 5) and a form step (Task 8).

---

### Task 1: Scaffold, git and tooling

**Files:**
- Create: Vite `svelte-ts` scaffold in the repo root, `.gitignore`, `.nvmrc` (`24`), `vitest.config.ts`
- Modify: `package.json` scripts

**Interfaces:**
- Produces: `npm run dev`, `npm run build` (output `dist`), `npm test` (= `TZ=Asia/Tokyo vitest run`)

- [ ] **Step 1:** Run `git init -b main`, then commit the spec and this plan: `git add docs && git commit -m "docs: travocket design and plan"`.
- [ ] **Step 2:** Scaffold into the current folder with `npm create vite@latest . -- --template svelte-ts`, keeping `docs/`. Delete the demo counter component and its asset.
- [ ] **Step 3:** `npm i idb-keyval` and `npm i -D vite-plugin-pwa vitest fake-indexeddb`. Look up current `vite-plugin-pwa` and Vitest setup with Context7 before writing their config.
- [ ] **Step 4:** Set `.gitignore` to the template's entries plus `.env*`, `dist`, `.DS_Store` and `.wrangler`. Write `vitest.config.ts` with `environment: 'node'` and `setupFiles: ['fake-indexeddb/auto']`.
- [ ] **Step 5:** Run `npm run build`. Expected: exits 0 and `dist/index.html` exists.
- [ ] **Step 6:** Commit with `chore: scaffold vite svelte-ts app`.

### Task 2: Date logic

**Files:**
- Create: `src/lib/types.ts`, `src/lib/dates.ts`
- Test: `src/lib/dates.test.ts`

**Interfaces:**
- Produces, in `types.ts`:
  ```ts
  export interface Code { id: string; label?: string; image: Blob }
  export interface Ticket {
    id: string; title: string; provider: string;
    startDate: string; endDate?: string; time?: string; // YYYY-MM-DD, HH:MM
    link?: string; note?: string; codes: Code[]; createdAt: number;
  }
  ```
- Produces, in `dates.ts`:
  - `todayISO(now?: Date): string`
  - `lastDay(t: Ticket): string` (endDate ?? startDate)
  - `isPast(t: Ticket, today: string): boolean`
  - `isValidToday(t: Ticket, today: string): boolean`
  - `groupTickets(tickets: Ticket[], today: string): { upcoming: { date: string; tickets: Ticket[] }[]; past: Ticket[] }`

- [ ] **Step 1: Write the failing tests**
  - `todayISO(new Date(2026, 11, 10, 0, 30))` returns `'2026-12-10'`. This runs under `TZ=Asia/Tokyo`, where `toISOString` would give the 9th.
  - `isPast` for start `2026-12-09` with no end date, today `2026-12-10`: `true`.
  - `isPast` for start `2026-12-08`, end `2026-12-10`, today `2026-12-10`: `false`. `isValidToday` for the same ticket: `true`.
  - `isValidToday` for start `2026-12-11`: `false`.
  - `groupTickets`:
    - Upcoming groups are keyed by `startDate` in ascending order.
    - Within a day, timed tickets come first in time order and untimed ones follow.
    - `past` is sorted by `lastDay`, newest first.
    - A ranged ticket that started yesterday and is valid today is in `upcoming` under yesterday's date.
- [ ] **Step 2:** Run `npm test -- dates`. Expected: FAIL because the module is missing.
- [ ] **Step 3:** Implement. Compare dates as strings, which is safe for `YYYY-MM-DD`. Build `todayISO` from `getFullYear/getMonth/getDate`.
- [ ] **Step 4:** Run `npm test -- dates`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: date grouping`.

### Task 3: Ticket validation

**Files:**
- Create: `src/lib/ticket.ts`
- Test: `src/lib/ticket.test.ts`

**Interfaces:**
- Consumes: `Ticket` from Task 2.
- Produces:
  - `newId(): string` (`crypto.randomUUID()`)
  - `PROVIDERS = ['Klook', 'KKday', 'Asoview', 'KidZania', 'Bus']`
  - `validateTicket(t: Ticket): string[]`, which returns user-facing messages; empty means valid.
  - `safeLink(url?: string): string | undefined`, which returns the URL only if its protocol is `http:` or `https:`.

- [ ] **Step 1: Write the failing tests.** Each case below starts from a valid ticket and changes one field.
  - Empty or whitespace title gives `['Add a title']`.
  - Missing `startDate` gives `['Pick a date']`.
  - `endDate < startDate` gives `['End date is before the start date']`.
  - `codes.length === 0` gives `['Add at least one code']`.
  - Link `javascript:alert(1)` gives `['Booking link must start with http:// or https://']`, and `safeLink` of it is `undefined`.
  - Link `https://example.com/b/123` is valid.
  - Empty link is valid.
- [ ] **Step 2:** Run `npm test -- ticket`. Expected: FAIL.
- [ ] **Step 3:** Implement. Parse links with `new URL()` inside try/catch.
- [ ] **Step 4:** Run `npm test -- ticket`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: ticket validation`.

### Task 4: Storage

**Files:**
- Create: `src/lib/storage.ts`
- Test: `src/lib/storage.test.ts`

**Interfaces:**
- Consumes: `Ticket`, `isPast` and `todayISO`.
- Produces (all async), using the `idb-keyval` store `createStore('travocket', 'tickets')` keyed by `ticket.id`:
  - `listTickets(): Promise<Ticket[]>`
  - `getTicket(id: string): Promise<Ticket | undefined>`
  - `saveTicket(t: Ticket): Promise<void>`
  - `deleteTicket(id: string): Promise<void>`
  - `deleteAll(): Promise<void>`
  - `deletePast(today: string): Promise<number>`, which returns the count removed.
  - `persistStorage(): Promise<boolean>`, which wraps `navigator.storage?.persist?.()` and returns `false` if unsupported.

- [ ] **Step 1: Write the failing tests** (fake-indexeddb is loaded by the setup file):
  - Saving and reading back keeps all fields. `codes[0].image` comes back as a `Blob` of the same `size`.
  - Saving the same id twice overwrites the ticket instead of duplicating it.
  - `deletePast('2026-12-10')` removes a ticket ending `2026-12-09`, keeps one ending `2026-12-10`, and returns `1`.
  - `deleteAll` then `listTickets` gives `[]`.
  - Clear the store in `beforeEach`.
- [ ] **Step 2:** Run `npm test -- storage`. Expected: FAIL.
- [ ] **Step 3:** Implement with `get/set/del/clear/values` from `idb-keyval`.
- [ ] **Step 4:** Run `npm test -- storage`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: indexeddb storage`.

### Task 5: Image crop and sizing

**Files:**
- Create: `src/lib/image.ts`
- Test: `src/lib/image.test.ts`

**Interfaces:**
- Produces:
  - `MAX_SIDE = 1600`
  - `fitSize(w: number, h: number, max = MAX_SIDE): { w: number; h: number }`
  - `loadImage(file: Blob): Promise<ImageBitmap>`, which rejects with `Error('Could not read that image')` on decode failure.
  - `cropToBlob(src: ImageBitmap, rect: { x: number; y: number; w: number; h: number }): Promise<Blob>`, which crops in source pixels, scales by `fitSize` and outputs `image/png`. PNG is lossless, so the QR edges stay sharp.

- [ ] **Step 1: Write the failing tests**
  - `fitSize(800, 600)` gives `{w: 800, h: 600}` (no upscaling).
  - `fitSize(1290, 2796)` gives `{w: 738, h: 1600}`, rounded.
  - `fitSize(3000, 1000)` gives `{w: 1600, h: 533}`.
  - `loadImage(new Blob(['nope']))` rejects with `'Could not read that image'`. If Node has no `createImageBitmap`, the function must still reject with that message, so wrap the whole call.
  - `cropToBlob` uses canvas. It is checked manually in Task 8, not unit-tested.
- [ ] **Step 2:** Run `npm test -- image`. Expected: FAIL.
- [ ] **Step 3:** Implement. `cropToBlob` uses `OffscreenCanvas` when available, otherwise a `<canvas>` with `toBlob`.
- [ ] **Step 4:** Run `npm test -- image`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: image crop and sizing`.

### Task 6: Design direction

**Files:**
- Create: `src/app.css` (tokens and base styles), and the `/impeccable` design context file wherever that skill puts it.
- Modify: `index.html` meta tags.

**Interfaces:**
- Produces: CSS custom properties that Tasks 7–10 use for colour, type scale, spacing and radius. Name them in the file; later tasks must not hard-code values.

- [ ] **Step 1:** Run `/impeccable` with this brief: "iPhone-only travel ticket wallet. Four screens: date-grouped list with a 'valid today' highlight and a collapsed Past section; add/edit form with crop step; full-screen QR viewer on pure white; settings. Fast at a gate, one-handed, readable in sunlight. System fonts only (no external fonts — offline and nothing leaves the phone)."
- [ ] **Step 2:** Write the tokens into `src/app.css`. In `index.html`, set `viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` and `theme-color`. Use safe-area insets in the base layout.
- [ ] **Step 3:** Run `npm run build`. Expected: exits 0.
- [ ] **Step 4:** Commit with `style: design tokens and base layout`.

### Task 7: App shell and ticket list

**Files:**
- Modify: `src/App.svelte`, `src/main.ts`
- Create: `src/components/TicketList.svelte`

**Interfaces:**
- Consumes: `listTickets`, `groupTickets`, `todayISO` and `isValidToday`.
- Produces:
  - `App.svelte` holds `view: { name: 'list' } | { name: 'form'; id?: string } | { name: 'viewer'; id: string } | { name: 'settings' }`.
  - `TicketList` props: `tickets: Ticket[]`, `onOpen(id)`, `onAdd()`, `onEdit(id)`, `onSettings()`.

- [ ] **Step 1:** Build the list:
  - A date heading per upcoming group.
  - Each row shows title, provider tag, time, and the range if there is an end date.
  - A "Valid today" badge.
  - A collapsed `<details>` element for Past.
  - An empty state with an Add button.
  - Tapping a row calls `onOpen`. An edit affordance calls `onEdit`.
- [ ] **Step 2:** Run `npm run dev` and check it at a 390px-wide viewport. Expected: the empty state shows. Seed one made-up ticket from the console (`saveTicket`) and check that it appears under its date.
- [ ] **Step 3:** Commit with `feat: ticket list`.

### Task 8: Add/edit form with cropper

**Files:**
- Create: `src/components/TicketForm.svelte`, `src/components/Cropper.svelte`

**Interfaces:**
- Consumes: `getTicket`, `saveTicket`, `deleteTicket`, `validateTicket`, `newId`, `PROVIDERS`, `loadImage` and `cropToBlob`.
- Produces:
  - `TicketForm` props: `id?: string`, `onDone()`.
  - `Cropper` props: `bitmap: ImageBitmap`, `onCrop(blob: Blob)`, `onCancel()`.

- [ ] **Step 1:** Build the form:
  - Fields: title, provider (`<input list>` with a `<datalist>` of `PROVIDERS`), `<input type="date">` start and end, `<input type="time">`, link (`type="url"`), note.
  - A codes list where each code has an optional label and can be removed or reordered with up/down.
  - "Add code" opens `<input type="file" accept="image/*">`, then `loadImage`, then `Cropper`.
  - Save runs `validateTicket` and shows the messages inline. Edit mode also has Delete, which asks for confirmation.
- [ ] **Step 2:** Build `Cropper`: show the image fitted to the screen, with a draggable and resizable rectangle on pointer events. Map the rectangle back to source pixels, then call `cropToBlob`. Start with the box covering the whole image.
- [ ] **Step 3:** If `loadImage` rejects, show its message by the Add code button. The form stays usable and nothing is added.
- [ ] **Step 4:** Manual check in dev with a made-up QR image (generate one with any offline tool, content `https://example.com/demo`):
  - Add a ticket, crop the code, save, and see it in the list.
  - Edit the ticket and change the end date.
  - Try a text file renamed `.png`: the error shows.
  - Set the end date before the start: the message shows.
- [ ] **Step 5:** Commit with `feat: add and edit tickets with crop`.

### Task 9: QR viewer

**Files:**
- Create: `src/components/QrViewer.svelte`, `src/lib/wakelock.ts`

**Interfaces:**
- Consumes: `getTicket` and `safeLink`.
- Produces:
  - `wakelock.ts`: `keepAwake(): Promise<() => void>`, which returns a release function. It is a no-op when `navigator.wakeLock` is missing or the request throws. Re-acquire on `visibilitychange` while open.
  - `QrViewer` props: `id: string`, `onClose()`.

- [ ] **Step 1:** Build the viewer:
  - A full-screen pure `#fff` background.
  - A horizontal CSS `scroll-snap` strip with one code per slide, each `object-fit: contain` and centred.
  - The label and "1 / 2" sit below the image, never over it.
  - The title is small at the top. A close button and an "Open booking" button appear only when `safeLink(link)` is set.
- [ ] **Step 2:** Create an object URL per code on mount and revoke them on destroy. Call `keepAwake` on mount and release it on destroy.
- [ ] **Step 3:** Manual check: open a ticket with 2 codes, swipe between them, close it, and confirm the console shows no errors.
- [ ] **Step 4:** Commit with `feat: full-screen qr viewer`.

### Task 10: Settings

**Files:**
- Create: `src/components/Settings.svelte`

**Interfaces:**
- Consumes: `deletePast`, `deleteAll`, `todayISO` and `persistStorage`.
- Produces: `Settings` props: `onClose()`, `onChanged()` (App reloads its tickets).

- [ ] **Step 1:** Build settings:
  - "Clear past tickets" asks for confirmation, then shows "Removed N".
  - "Delete all tickets" asks for confirmation.
  - Show storage used from `navigator.storage.estimate()` when available.
  - Show "Saved permanently on this phone" or "iOS may clear data if storage runs low — add Travocket to your Home Screen" based on `navigator.storage.persisted()`.
  - Show one line noting that deleting the app from the Home Screen removes all its data.
- [ ] **Step 2:** In `main.ts`, call `persistStorage()` on start when `matchMedia('(display-mode: standalone)').matches`.
- [ ] **Step 3:** Run `npm test` (the full suite). Expected: all pass.
- [ ] **Step 4:** Commit with `feat: settings`.

### Task 11: PWA, offline and lockdown headers

**Files:**
- Modify: `vite.config.ts`
- Create: `public/_headers`, a placeholder icon set in `public/icons/` (plain coloured square with "P", replaced in Task 13)

**Interfaces:**
- Produces: the manifest (`name: 'Travocket'`, `display: 'standalone'`, `start_url: '/'`, `background_color` and `theme_color` from the Task 6 tokens) and a service worker that precaches every built asset.

- [ ] **Step 1:** Configure `VitePWA({ registerType: 'autoUpdate', injectRegister: 'script', workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] }, manifest: {...} })`. Add `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">` (180×180).
- [ ] **Step 2:** Write `public/_headers`. The CSP backs up the "nothing leaves the phone" rule.
  ```
  /*
    Content-Security-Policy: default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
    Referrer-Policy: no-referrer
    X-Content-Type-Options: nosniff
  ```
- [ ] **Step 3:** Run `npm run build && npx vite preview`. In the browser, confirm that DevTools shows the service worker active and that the CSP header applies. Note that `vite preview` doesn't serve `_headers`, so recheck the CSP after deploy in Task 14. Then switch the network offline, reload, and check that the app and a saved QR still show.
- [ ] **Step 4:** Commit with `feat: pwa manifest, offline precache, security headers`.

### Task 12: Private GitHub repo

**Files:** none.

- [ ] **Step 1:** Run `gh auth status`. If `junrillg` isn't the active account, run `gh auth switch --user junrillg`, then run `gh auth status` again. Expected: `junrillg` is active.
- [ ] **Step 2:** Scan the history for personal data with `git log -p | grep -iE 'BEGIN .*PRIVATE|password|token|@gmail'`. Expected: no matches.
- [ ] **Step 3:** Run `gh repo create junrillg/travocket --private --source . --push`. Expected: `gh repo view junrillg/travocket --json visibility` shows `PRIVATE`.

### Task 13: Repo presentation and real icon

**Files:**
- Create or modify: the logo, `README.md` and anything else `/repo-presentation` decides on
- Modify: `public/icons/*`, which are regenerated from the logo

- [ ] **Step 1:** Run `/repo-presentation`. Tell it that the logo doubles as the PWA icon, the repo goes public later, and screenshots may use only made-up tickets.
- [ ] **Step 2:** Export the logo as a 180 px apple-touch-icon and as 192 px, 512 px and 512 px maskable manifest icons, replacing the placeholders. Run `npm run build`. Expected: exits 0.
- [ ] **Step 3:** Commit and push on a branch, open a PR, and merge it to `main`.

### Task 14: Cloudflare Pages deploy

**Files:** none (dashboard settings).

- [ ] **Step 1:** Authenticate the Cloudflare MCP if it's possible to connect git through it. Otherwise, the owner does this step in the dashboard: Workers & Pages → Create → Pages → Connect to Git, select `junrillg/travocket`, set project name `travocket`, production branch `main`, build `npm run build`, output `dist` and env `NODE_VERSION=24`. If `travocket` is taken, stop and tell the owner, because the URL would differ.
- [ ] **Step 2:** Check the first deploy:
  - `curl -sI https://travocket.pages.dev` returns `200` and the CSP header.
  - `https://travocket.pages.dev/sw.js` returns `200`.
- [ ] **Step 3:** Prove that a merge deploys: merge a trivial PR, such as a README tweak, and confirm the new deploy shows in Pages for `main`.
- [ ] **Step 4:** Owner check on the iPhone:
  - Open the site in Safari, then Share → Add to Home Screen.
  - Add a made-up ticket.
  - Turn on Airplane Mode, open the app and see the QR.
