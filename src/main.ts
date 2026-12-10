import { mount, unmount } from 'svelte'
import './app.css'
import App from './App.svelte'
import Landing from './Landing.svelte'
import { persistStorage } from './lib/storage'
import { chooseSurface } from './lib/surface'

const standalone = matchMedia('(display-mode: standalone)').matches
// Ask iOS to keep our data once the app is installed to the Home Screen.
if (standalone) void persistStorage()

// Wide browser windows get the landing page, narrow ones (and the Home Screen app) the app.
// Crossing 768px swaps them in place: no reload, nothing the app stores is touched.
const target = document.getElementById('app')!
const pick = () => chooseSurface({ width: innerWidth, standalone })
let current = pick()
let instance = mount(current === 'app' ? App : Landing, { target })

if (!standalone) {
  matchMedia('(max-width: 768px)').addEventListener('change', () => {
    const next = pick()
    if (next === current) return
    void unmount(instance)
    current = next
    instance = mount(next === 'app' ? App : Landing, { target })
    scrollTo(0, 0)
  })
}
