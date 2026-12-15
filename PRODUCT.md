# Product

<!-- impeccable:product-schema 1 -->

> Written from the approved spec (`docs/superpowers/specs/2026-12-10-travocket-design.md`)
> and the Task 6 brief. No interview round was possible; facts marked *(inferred)* are
> the builder's reading and should be confirmed by the owner.

## Platform

web

## Users

One person, the owner, showing their own trip bookings (bus, theme parks, activities)
and their vouchers at a gate or on a bus. Usually outdoors, often in bright sun, phone in one
hand *(inferred)*.

## Product Purpose

One place on the iPhone for every booking's voucher QRs. The list shows bookings by date with
today's valid bookings highlighted; one tap shows the voucher QR full screen on white, offline.
Success: the right QR is on screen within a couple of seconds at the gate, with no signal.

## Operating Context

- Installed to the iPhone home screen and used offline.
- Vouchers come from screenshots of provider apps or emails, cropped to the code on save.
- Gate staff scan the screen, so the QR view is pure white and nothing sits on the code.

## Capabilities and Constraints

- Five screens: list for the current trip (Upcoming and Past tabs, search, valid-today
  highlight, swipe to mark used, edit or delete), Trips page (every trip with dates and count,
  swipe to rename or delete), add/edit form with provider picker, trip picker and crop
  step, full-screen QR viewer, settings (appearance, cleanup, storage upgrade).
- Booking status: used, cancelled or rebooked, set by hand; any status moves it to Past. An
  unmarked booking whose time is up asks "Used it?".
- Trips: many per phone, each a name only. The app opens on the trip with a booking valid today,
  else the soonest upcoming one. Trips can be added, renamed and deleted; deleting one with bookings
  needs a typed answer to a small sum. Trips need the one-time storage upgrade the owner starts from
  the list or Settings, which copies and verifies every booking before switching, and keeps the old
  copy on the phone as a backup; the app never deletes it.
- iOS Safari / home-screen PWA only. No brightness control from the web; the user raises it.
- System fonts only, no external fonts, images or CDNs. Nothing leaves the phone.
- Providers show a tile next to their name. Booking platforms (Klook, KKday, Trip.com, Agoda,
  Booking.com, Expedia, GetYourGuide, Viator, Asoview, KidZania, Airbnb, Hotels.com) get an
  original monogram tile: short initials on a fixed brand-like colour. No real logo, logo shape or
  wordmark is copied. Transport (Bus, Train, Flight, Ferry) gets a white line icon on the app's
  action blue. Anything else is Custom: a name, an icon from ~45 travel line icons (Lucide, ISC) and a
  tile colour from a small palette. Old free-text providers show a neutral ticket-icon tile.
- Appearance: System (default, follows the iPhone), Light or Dark, chosen in Settings and kept on
  the phone. The QR viewer stays white in every theme.

## Brand Commitments

Name: Travocket. Brand: light blue `#8fd3f4` (logo, splash, illustrations only) with action blue `#0369a1` (`--color-accent`) for buttons and links. Logo: an original white snow bear wearing a deep-blue backpack with a ticket peeking out, on the light-blue ground (`public/favicon.svg`; full-bleed icon master `assets/icon.svg`).

## Evidence on Hand

No real bookings or vouchers in the repo, ever. Demo content uses made-up bookings.

## Product Principles

1. The QR viewer wins every trade-off: fast, white, nothing on top of the code.
2. Findable in one glance: today's bookings stand out from everything else.
3. One-handed: primary actions sit within thumb reach and are large.
4. Private by construction: no network, no tracking.

## Accessibility & Inclusion

Readable in sunlight: body text ≥4.5:1 (most pairs are far higher), 44px minimum tap
targets, no pinch-zoom lock, reduced-motion respected *(inferred standard: WCAG 2.2 AA)*.
