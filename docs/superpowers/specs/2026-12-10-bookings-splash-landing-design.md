# Travocket: bookings, splash and desktop landing (design)

Date: 2026-12-10 · Status: draft, awaiting owner approval. Builds on
[2026-12-10-travocket-design.md](2026-12-10-travocket-design.md), and every constraint there still holds.

## Intent

At the gate, for example at a character theme park, the owner opens that day's entry and shows a
separate QR code for each family member: Papa, Mama, Daughter 1 and Daughter 2. Gate staff sometimes
want to see the original ticket page, so each person's code can also carry the real ticket link. The
app has to work for any kind of booking, not just attractions. The public URL should also explain
itself on a desktop, and launching the app should feel finished.

## Goals

1. **Generic naming.**
   - The entry is a **Booking**: an attraction, bus, train, hotel or tour. Each code inside it is a
     **Ticket**.
   - All UI copy changes to match: "Add booking", "Edit booking", "4 tickets", "Delete all bookings",
     "Clear past bookings", "This booking is no longer on this phone", empty states, aria labels and
     the README.
2. **A link per ticket.**
   - Each ticket in the form gets an optional link field below its label.
   - In the viewer the label sits under the QR as plain text.
   - Below the label is a **separate** button, "Open ticket link ↗", shown only when that ticket has
     a link.
   - Label and link are never the same control (owner decision).
3. **Ticket picker.** It is already shipped (chips at the bottom jump to a ticket). Keep it and use
   the labels.
4. **Quick labels.**
   - The form offers one-tap label chips: Adult and Child by default (owner change; was Papa, Mama, Daughter 1, Daughter 2).
   - Settings edits the list.
   - The list is stored on the phone only, in localStorage.
5. **Booking number.**
   - An optional plain-text field on the booking, shown in the viewer header area as small selectable
     text.
   - It is the fallback when a QR won't scan: staff can type it in.
6. **Booking link.**
   - The existing per-booking link is renamed "Booking link".
   - The viewer shows it only when the current ticket has no link of its own, so the screen never has
     two link buttons.
7. **Now / Next.**
   - The Today group stays at the top of the list.
   - Within Today, the next booking whose time is at or after the current time gets a "Next" marker.
   - Today's bookings with no time show no marker.
   - Nothing changes on other days.
8. **Splash.**
   - (a) iOS launch images (`apple-touch-startup-image`) for current iPhone sizes, in light and dark.
     The snow bear mark sits on the light-blue brand ground, so a Home Screen launch never flashes white.
   - (b) A short in-app intro of 600–900 ms: the ticket slides into the pocket and the app fades in.
     It runs once per cold launch and is skipped under `prefers-reduced-motion`. A tap skips it, and
     it never delays the list or a QR beyond that time.
9. **Desktop landing page.**
   - The choice depends only on window width.
   - Wider than 768 CSS px: `travocket.pages.dev` shows the landing page.
   - 768 px or narrower: it shows the app. That covers an iPhone, or a desktop window made narrow.
   - It switches live as the window is resized.
   - The Home Screen app (`display-mode: standalone`) always shows the app.
   - There is no "Open the app here" link, so a desktop visitor never sees the app at full width
     (owner decision).
   - The page holds:
     - what Travocket is;
     - real app screenshots;
     - original graphics: SVG illustrations in the brand style, such as a pocket, tickets and a phone
       frame;
     - how it works in three steps;
     - the privacy promise (everything stays on the phone, nothing uploaded);
     - a QR code of `https://travocket.pages.dev` to open it on an iPhone, with the "Share → Add to
       Home Screen" steps;
     - a link to the GitHub repo.

## Non-goals

- Sharing tickets to other people's phones, accounts or sync.
- Location or time notifications, widgets and Live Activities (not available to a PWA on iOS).
- Search. Not requested, and the list is short per trip. Add it when the list grows.
- A trip grouping level.

## Anti-goals

- Anything that delays showing a QR. The intro must never block a tap on a booking.
- Invented landing-page content: no fake reviews, user counts, press logos or ratings. Screenshots use
  made-up bookings only.
- Copied brand art: no third-party logos or character art, including the attraction in the example.
- Any runtime network request. The landing page's QR is a static asset generated at build or dev
  time, and its fonts and graphics are bundled.
- Losing existing data. Stored tickets from the current version must load unchanged.

## Constraints

- Same stack: Svelte 5, Vite, vite-plugin-pwa, idb-keyval.
- The CSP in `public/_headers` stays as strict as it is: no inline scripts, `img-src 'self' blob:
  data:`.
- **Storage compatibility.**
  - Keep the IndexedDB database, store and record shape.
  - New fields are optional additions: `Code.link?`, and `Ticket.ref?` for the booking number.
  - Renaming internal TypeScript names is optional and left to the builder. The rename is about what
    the user sees.
- Ticket links go through the existing `safeLink`: http and https only, opened with
  `rel="noopener noreferrer"`.
- Design through `/impeccable`, following the sky-blue system in DESIGN.md. The QR viewer
  stays pure white.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **A. Booking (entry) + Ticket (per code), chosen** | It matches how Klook, KKday and Agoda talk, and it covers every kind of booking. "Ticket" stays the word for what's shown at a gate. |
| B. "Attraction" | Reads wrong for a bus, train or hotel. |
| C. "Pass" (Wallet style) | Generic, but "4 passes" inside one pass is confusing. |
| Landing: separate route `/about` | A desktop visitor to the root URL would still see a phone app first. Rejected. |
| **Landing: same URL, chosen by window width (owner decision)** | One URL to share. The phone always gets the app. |

## Decided by the owner

- Booking/Ticket naming, the build order (1 bookings, 2 splash, 3 landing) and graphics on the landing
  page.
- Label and link are separate. The link is a button under the label.
- Chips at the bottom jump to a ticket.

## Left to the builder

- Exact launch-image size list and how it is generated (a headless Chromium script, as the icons
  were).
- The quick-label editor UI in Settings.
- Where the booking number sits in the viewer.
- Landing layout and illustration specifics, within `/impeccable` and DESIGN.md.
- Tests: pure logic (the Next marker, label list persistence, the landing-or-app decision function)
  gets unit tests.

## Builder-check rulings (builder's calls, owner may override)

- **Intro and taps.** The intro overlay uses `pointer-events: none` and only covers the screen while it
  fades. A tap always reaches the list underneath, so a booking is never one tap further away.
  "A tap skips it" is dropped.
- **GitHub link.** The repo is already public (`junrillg/travocket`), so the landing page links to it
  directly.
- **"Open the app here".** Dropped by the owner. Width alone decides, as in goal 9.
- **Next marker.**
  - It considers every booking valid today, including multi-day ones that started earlier, with a
    time at or after now.
  - It updates whenever the list refreshes, which already happens on open and when the app returns to
    the front. There is no timer.
- **Deploys.** Each phase merges and deploys on its own, and each leaves the site consistent. Phase 1
  ships the rename together with the new fields and README changes.
- **Launch image ground.** It follows the device theme: the existing `--color-bg` light `#f2f9fe` and
  dark `#0b0f15`, with the bear mark centred. A pinned theme that differs from the device's shows
  the device-theme image for the moment before the app paints. That is accepted.

## Naming check (2026-12-10)

- **The list is called "Bookings".** That is the most common word for it: Klook, Trip.com,
  GetYourGuide, Viator and Agoda's website use it, and Asoview's 予約管理 means the same.
- **Each code is a "ticket".** That is the most common word across attractions (Disney, USJ,
  GetYourGuide, Asoview), transport (Trip.com, JR, airline boarding passes) and Apple's "event
  ticket".
- **Rejected alternatives:**
  - "Trips" means an itinerary in TripIt and Tripsy.
  - "Orders" is used only by KKday.
  - "Voucher" is mainly a marketplace word.
  - "Pass" is too broad.

This confirms Booking + Ticket.

## Naming update (owner, 2026-12-10)

Follow Klook's wording throughout: the list and each entry are **Bookings**, and each per-person code
inside a booking is a **Voucher**. This replaces "Ticket" everywhere in this design:
- "Add voucher" and "N vouchers".
- "Open voucher link ↗".
- Picker chips read "Voucher N" when a voucher has no label.
- The tagline becomes "Every booking's vouchers, offline on your iPhone."
