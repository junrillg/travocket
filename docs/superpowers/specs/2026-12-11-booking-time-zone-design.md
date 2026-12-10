# Travocket: booking time zone (short design)

Date: 2026-12-11 · Status: owner request; builder calls are marked.

## Intent

A booking's time is in the place it happens. For example, 14:00 in Japan is 13:00 at home in the
Philippines. Before the trip, the list should show both. Once the phone is in the same zone, it shows
one time. Calendar events must fire at the right moment.

## Design

- **Data.**
  - `Ticket.tz?: string` is an optional IANA zone, such as `Asia/Tokyo`. When it is missing, the
    booking uses the phone's zone, which is how every existing record behaves, so nothing migrates.
- **Form.**
  - A "Time zone" select sits next to Time and shows only when a time is set.
  - The first option is "Phone's time zone (<current zone>)", with an empty value.
  - Then come common travel zones (builder call): Asia/Tokyo, Asia/Seoul, Asia/Manila, Asia/Singapore,
    Asia/Hong_Kong, Asia/Shanghai, Asia/Taipei, Asia/Bangkok, Asia/Ho_Chi_Minh, Asia/Jakarta,
    Asia/Kuala_Lumpur, Asia/Kolkata, Asia/Dubai, Australia/Sydney, Pacific/Auckland, Europe/London,
    Europe/Paris, America/Los_Angeles, America/New_York and Pacific/Honolulu. Each is labelled with
    its city and short zone name.
  - A stored zone outside the list is still shown as selected.
- **Display (list rows).**
  - If `tz` is set and its UTC offset at the booking's date and time differs from the phone's offset,
    show `14:00 (2PM) JST · 13:00 (1PM) PHT`. That is the booking-zone time first, then the phone-zone
    time.
  - Zone names come from `Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })`. This gives names
    such as "GMT+9" where the locale has no abbreviation (builder call: no hand-made abbreviation
    table).
  - If the offsets are the same, for example once you're in Japan, show just `14:00 (2PM)`.
  - If the phone-zone time falls on a different day, add the short day, such as `Sat 01:00 (1AM) PHT`.
- **Calendar.**
  - A booking with `tz` gets DTSTART and DTEND in UTC (`...Z`), so it fires at the true instant in any
    zone.
  - Without `tz`, it stays floating local, as before.
  - The day-before alert is relative to the booking's own local time. For example, 20:00 the evening
    before in Japan.
- **Next marker.** It compares the booking's start instant with now, so a Tokyo 14:00 booking seen from
  Manila counts as 13:00.
- **Not doing (builder call):**
  - Moving a booking between date groups when the converted time crosses midnight. The date grouping
    stays on the booking's own date.
  - Time zones for untimed bookings.
