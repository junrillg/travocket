# Travocket: trips and storage upgrade (design)

Date: 2026-12-11 · Status: owner-agreed in conversation; builder calls are marked.

## Intent

The owner keeps several trips on one phone (for example Japan in December, another trip later)
and wants each trip's bookings grouped on their own. Trips can be added, renamed and deleted.
Every destructive action (trip, booking, voucher) asks first. Bookings already on the phone must
carry over with nothing lost, through a storage upgrade the owner starts by tapping a button,
with every record checked before the app switches over.

## Goals

- Many trips. The app opens straight into the current trip; other trips are one tap away.
- Create, rename and delete trips. Move a booking between trips.
- Confirmation on delete trip, delete booking (exists) and remove voucher (new).
- A user-started "Upgrade storage" that copies everything into a new database, verifies every
  record byte for byte, and only then switches. The old data stays untouched until the owner
  removes it separately.

## Non-goals

- Backup/export, sync, sharing trips, trip dates or trip cover images.
- Trips on the old storage. Trips need the upgrade.
- Automatic upgrade. The owner taps the button.

## Anti-goals (a failure even if it works)

- Any path where a voucher is lost: a crash, full storage or iOS killing the app mid-copy must
  leave the phone exactly as before.
- Getting to a QR at the gate becomes slower than today.
- Deleting a trip with bookings by accident.

## Constraints

- iOS Safari / home-screen PWA, offline, nothing leaves the phone (`PRODUCT.md`).
- idb-keyval creates a store only when its database is first created
  (`node_modules/idb-keyval/dist/index.js:14-15`). The existing `travocket` database already
  holds `tickets`, so a new store cannot be added to it through idb-keyval. A rename means a new
  database.
- WebKit fails re-storing Blobs read from IndexedDB; images are stored as bytes
  (`src/lib/storage.ts:31`). The reconnect-and-retry wrapper (`storage.ts:13`) must carry over.
- No real bookings in the repo, tests use made-up data (`fake-indexeddb` is installed).

## Approaches considered

1. **Keep `travocket/tickets`, rename in code only; trips in a separate DB.** Least risk, no copy.
   Rejected by the owner: they want the data really moved to a new store.
2. **User-started copy to a new database, verify, then switch (chosen).** Doubles image storage
   briefly and needs a verify step, but the old data is never touched, so every failure falls
   back to "as before".
3. **Drop idb-keyval and version-upgrade the same database in place.** Cleanest end state, but it
   changes the existing data in place, so a failure mid-upgrade has no untouched copy to fall back
   to. Rejected.

## Design

### Data

```ts
interface Trip { id: string; name: string; createdAt: number }
interface Booking { /* today's Ticket fields */ tripId: string }
```

- Code renames `Ticket` to `Booking` throughout (types, files, components) as part of this work.
- A trip is a name only. Its date range comes from its bookings (builder call).

### Storage

- **Old:** database `travocket`, store `tickets` (idb-keyval). Read-only once upgraded.
- **New:** database `travocket-v2`, version 1, opened with plain IndexedDB `onupgradeneeded`
  creating three stores: `bookings`, `trips`, `meta` (builder call: plain IndexedDB for opening so
  all three stores exist; idb-keyval's `get/set/values/del` can still run against each store via a
  custom `UseStore`).
- Images stay stored as bytes. The retry-once-on-failure wrapper wraps the new stores too.
- **Which storage is live:** the `meta` store holds `{ key: 'upgraded', at: <ms>, count: <n> }`.
  The app uses the new database only when that record exists. Otherwise it uses the old store
  exactly as today. The record is written last, in its own transaction, after verification.
- **Fresh install** (old store empty or missing): the app creates `travocket-v2`, writes the
  `upgraded` record with `count: 0`, and never shows the upgrade button.

### Upgrade storage (Settings button, plus a banner on the list)

Banner on the list while not upgraded: "Upgrade storage to group bookings into trips" with an
Upgrade button. The same button lives in Settings.

Steps, in order. Any failure stops, deletes the whole `travocket-v2` database, leaves the old store
untouched, and shows what failed with a "Try again" button.

1. **Room check.** Sum image byte sizes of all old records. If `navigator.storage.estimate()`
   reports `quota - usage` below that sum plus 20 % headroom, stop and say how much space is
   needed. If `estimate` is unsupported, continue (builder call).
2. **Ask for persistence** (`persistStorage()`, already exists).
3. **Snapshot.** Read every old record once. This list is the source of truth for copy and verify.
4. **Create the trip.** One trip, name `"<Month> <Year> Trip"` from the earliest booking's
   `startDate` (for example `December 2026 Trip`).
5. **Copy.** Write each booking with `tripId` set, and the trip, in one `readwrite` transaction
   over `bookings` and `trips` (builder call: one transaction means all-or-nothing; if the size
   makes one transaction fail on iOS in testing, fall back to per-record writes, since the cleanup
   on failure covers partial copies).
6. **Verify.** Re-open the new database fresh and read every record back. For each old record:
   same key exists, every non-image field deep-equals the old one (plus `tripId`), the same number
   of vouchers in the same order, and each voucher image's SHA-256 (`crypto.subtle.digest`)
   and MIME type match. Record counts must be equal. The trip must exist.
7. **Switch.** Write the `meta.upgraded` record. Reload the list from the new storage.
8. Report: "Upgraded N bookings. Your old copy is kept until you remove it."

**While upgrading** the whole app is locked behind a progress overlay (no list, form or
Settings), so nothing can be added or edited mid-copy (builder call).

**Remove old copy** (Settings, shown only after upgrade while the old database exists):

1. Compare the old store with `travocket-v2` by key. Any old record missing from the new
   database, or changed since the upgrade (an old cached build could still write there), is
   copied across with its trip set to the current trip, verified the same way, and reported.
2. Only when every old record is present and verified: confirm dialog, then
   `indexedDB.deleteDatabase('travocket')`. Any failure: stop, delete nothing (builder call).

**Leftovers on startup:** a `travocket-v2` without the `upgraded` record is a half-built copy
(iOS killed the app mid-upgrade). Delete it on startup and stay on the old store.

**Old records with a `Blob` image** (pre-bytes format, see `fromStored`) are converted to bytes
during the copy. All image bytes are read before the copy transaction opens, so no `await` on
non-IndexedDB work happens inside it and the transaction cannot auto-commit early.

Concurrency: two open tabs are unlikely on a home-screen app and not handled (builder call).

### Home screen and trip switching

- **Not upgraded:** today's list, unchanged, plus the banner.
- **Upgraded, no trips:** one large "Create a trip" button only.
- **Upgraded:** the header shows the current trip's name as a switcher. Tapping it lists all trips
  plus "New trip". The list below shows only that trip's bookings, grouped by date as today.
- `tripId` is optional in the type while the phone is still on the old storage.
- **Current trip on open:** the trip with a booking valid today (two such trips: the one
  with the earlier booking time today); otherwise the one with the
  soonest upcoming booking; otherwise the most recently created. A trip picked by hand stays on
  screen until the app is next cold-started; then the automatic pick runs again (builder call:
  in-memory only, so the gate case always lands right).

### Create / rename trip

```
┌───────────────────────────────┐
│ New trip                      │
│ ┌───────────────────────────┐ │
│ │ December 2026 Trip        │ │  grey placeholder, box empty
│ └───────────────────────────┘ │
│        [ Cancel ]  [ Create ] │
└───────────────────────────────┘
```

- The default name is placeholder text, not a value: the box starts empty, typing replaces
  nothing, and Create with an empty box saves the default name.
- Default for a new trip: the current month and year, `"<Month> <Year> Trip"`, month in English
  full name (builder call: `toLocaleString('en', { month: 'long' })` so it reads the same as the
  owner's example).
- Rename: same dialog, box prefilled with the current name. Saving an emptied box keeps the old
  name (builder call).
- Names are trimmed. Duplicate names are allowed.

### Booking form

- New bookings go into the trip on screen.
- A "Trip" select moves a booking to another trip. Saving switches the list to that trip
  (builder call).
- **Remove voucher** now asks first: "Remove voucher N? It is deleted when you save." Booking
  delete keeps its existing confirm.

### Delete trip

Reached from the trip's rename dialog (a "Delete trip" button).

- **Empty trip:** a normal confirm: "Delete '<name>'?".
- **Trip with bookings:** an in-app dialog (not `confirm()`):
  - States the consequence plainly: "This deletes '<name>' and its 7 bookings, including 12
    vouchers. This can't be undone."
  - A simple sum to type: "To confirm, what is 4 + 7?" Two random numbers from 2 to 9 (builder
    call), numeric keypad (`inputmode="numeric"`).
  - The Delete button stays disabled until the answer is right. A wrong answer shows nothing
    more than the disabled button.
  - On delete: remove the trip's bookings, then the trip. After deleting, the app picks the
    current trip again by the rule above.

### Settings

- "Remove past bookings", "Delete all bookings" and "Add all to calendar" keep working across
  **all trips**, as today (builder call). Their wording names that: "from all trips". App keeps
  one list of every booking and filters it per trip for the list screen.
- "Delete all bookings" also deletes every trip, so the app lands on "Create a trip". "Remove
  past bookings" keeps trips, even ones it leaves empty (builder call).
- Upgrade storage / Remove old copy as above.

## Tests (builder calls on scope)

One test file for the upgrade using `fake-indexeddb`:

- Happy path: N bookings with images copied, verified, switched; old store still intact.
- Failure mid-copy (a store whose `put` throws on the third record): new database deleted, no
  `upgraded` record, old store unchanged, app still reads the old store.
- Verify catches a changed byte in one image (tamper between copy and verify).
- Fresh install: no button, `upgraded` written with `count: 0`.
- Half-built `travocket-v2` on startup is deleted; app stays on old store.
- Remove old copy: a record added to the old store after upgrade is copied across before the
  old database is deleted.

Plus small tests for the default trip name and the current-trip pick.

## Left to the builder

- Component split (trip switcher, trip dialog, delete dialog) and file names after the rename.
- Exact copy in banners and errors, within the wording above.
- Styling, following `DESIGN.md`.
