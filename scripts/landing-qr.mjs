// Writes public/landing-qr.svg: a QR of the live site for the desktop landing page.
// Run after changing the URL or colours, then commit the SVG (no runtime QR library):
//   node scripts/landing-qr.mjs
import { writeFileSync } from 'node:fs'
import QRCode from 'qrcode'

const svg = await QRCode.toString('https://travocket.pages.dev', {
  type: 'svg',
  margin: 2,
  color: { dark: '#0b2540', light: '#ffffff' },
})
writeFileSync(new URL('../public/landing-qr.svg', import.meta.url), svg)
