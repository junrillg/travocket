export interface Code { id: string; label?: string; link?: string; image: Blob }
export interface Booking {
  id: string; title: string;
  provider: string; // the name; presets are matched case-insensitively (src/lib/providers.ts)
  providerIcon?: string; providerColor?: string; // custom provider only: icon key, swatch key
  startDate: string; endDate?: string; time?: string; // YYYY-MM-DD, HH:MM
  tz?: string; // IANA zone of `time`, e.g. Asia/Tokyo; missing = the phone's zone
  link?: string; ref?: string; note?: string; codes: Code[]; createdAt: number;
  tripId?: string;
}
export interface Trip { id: string; name: string; createdAt: number }
