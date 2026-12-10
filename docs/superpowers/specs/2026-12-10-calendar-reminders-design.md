# Travocket: calendar reminders (short design)

Date: 2026-12-10 · Status: approved by the owner.

## Intent

Be reminded of bookings (tomorrow, and shortly before the start) without breaking "nothing leaves the
phone". An iPhone web app cannot schedule local notifications, and Web Push needs a server, so the
reminders are alerts on iPhone Calendar events that Travocket creates on the device.

## Approaches

| Approach | Trade-off |
|---|---|
| **Calendar alerts via .ics (chosen by owner)** | Reliable, offline and private. An edited booking has to be re-added. |
| Web Push through a server | True notifications, but booking times leave the phone and it needs a backend. |
| In-app banner only | Nothing fires while the app is closed. |

## Design

- **Defaults, based on common practice:** an alert the day before at 20:00, and an alert 2 hours before the
  start time. Bookings with no time are all-day events and get only the day-before alert.
- **Settings → Reminders:**
  - Day before: Off, 18:00, 20:00 or 21:00.
  - Before start: Off, 30 min, 1 h, 2 h or 3 h.
  - These are stored in localStorage key `travocket-reminders`.
  - Also here: an "Add all upcoming bookings to Calendar" button, which writes one .ics with every booking
    that isn't past.
- **Per booking:** an "Add to Calendar" button. It writes one .ics for that booking.
- **The .ics:**
  - VCALENDAR 2.0 with one VEVENT per booking.
  - Times are floating local, with no TZID, so they follow the phone's clock.
  - A timed event is 1 hour long. An all-day event runs from the start date to end date + 1, as DATE values.
  - SUMMARY is the title. DESCRIPTION holds the provider and "Booking no. X". URL is the booking link,
    through safeLink.
  - Each enabled alert is a VALARM with ACTION:DISPLAY and a relative TRIGGER.
  - The UID is stable per booking (`<id>@travocket`).
  - Text is escaped per RFC 5545, lines end in CRLF, and long lines are folded at 75 octets.
- **Delivery:** a Blob of type `text/calendar`, opened through an `<a download>` link with an object URL.
  This needs a check on a real device. If the installed app can't hand the file to Calendar, fall back
  to `navigator.share({ files })`.
- **Not doing:** a "Tomorrow" banner, since the list already shows a Tomorrow group. Also not updating events
  already in Calendar.
