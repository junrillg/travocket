import { mount, unmount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { persistStorage } from './lib/storage'
import { chooseSurface } from './lib/surface'

const standalone = matchMedia('(display-mode: standalone)').matches
// Ask iOS to keep our data once the app is installed to the Home Screen.
if (standalone) void persistStorage()

// Wide mouse-driven windows get the landing page; narrow ones, touch phones (any orientation) and
// the Home Screen app get the app. Crossing 768px swaps them in place: no reload, nothing the app stores is touched.
// The landing is a separate chunk, fetched only when that surface is chosen (still precached for offline).
const target = document.getElementById('app')!
const coarseQuery = matchMedia('(pointer: coarse)')
const pick = () => chooseSurface({ width: innerWidth, standalone, coarse: coarseQuery.matches })
const show = async (surface: 'app' | 'landing') =>
  mount(surface === 'app' ? App : (await import('./Landing.svelte')).default, { target })

let current = pick()
let instance = await show(current)

if (!standalone) {
  const reevaluate = async () => {
    const next = pick()
    if (next === current) return
    void unmount(instance)
    current = next
    const mounted = await show(next)
    // The landing chunk can still be loading when the window crosses back: drop the stale mount.
    if (current !== next) return void unmount(mounted)
    instance = mounted
    scrollTo(0, 0)
  }
  matchMedia('(max-width: 768px)').addEventListener('change', reevaluate)
  coarseQuery.addEventListener('change', reevaluate)
}

// Updates: the service worker installs a new build in the background (skipWaiting + clientsClaim), but the
// page already running keeps the old code. Reload onto the new build when it takes over, unless the user
// has touched the app since it came to the front (a half-filled form must not vanish); then the new build
// shows at the next launch instead. A home-screen app is resumed rather than relaunched, so check on resume too.
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let touched = false
  addEventListener('pointerdown', () => (touched = true), { capture: true, passive: true })
  addEventListener('keydown', () => (touched = true), { capture: true, passive: true })
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!touched) location.reload()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    touched = false
    void navigator.serviceWorker.getRegistration().then((r) => r?.update())
  })
}
