<script module lang="ts">
  // App remounts whenever the window crosses 768px; the intro plays once per page load, not per mount.
  let introPlayed = false;
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import BookingForm from './components/BookingForm.svelte';
  import QrViewer from './components/QrViewer.svelte';
  import BookingList from './components/BookingList.svelte';
  import Settings from './components/Settings.svelte';
  import Intro from './components/Intro.svelte';
  import { initStorage, listBookings } from './lib/storage';
  import type { Booking } from './lib/types';

  type View =
    | { name: 'list' }
    | { name: 'form'; id?: string }
    | { name: 'viewer'; id: string }
    | { name: 'settings' };

  let view = $state<View>({ name: 'list' });
  let bookings = $state<Booking[]>([]);
  let loadError = $state(false);
  // Once per page load (module flag survives remounts), never under reduced motion, gone on the first navigation.
  let intro = $state(!introPlayed && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  introPlayed = true;

  async function refresh() {
    try {
      bookings = await listBookings();
      loadError = false;
    } catch {
      loadError = true; // keep the last good list
    }
  }

  function go(next: View) {
    intro = false; // never hold a fading overlay over a QR
    view = next;
    if (next.name === 'list') refresh();
  }

  onMount(() => {
    // Pick old or new storage before the first read. If that fails, stay on the old store (the default).
    initStorage().catch((e) => console.error('initStorage failed', e)).then(refresh);
    // A home-screen app can stay open past midnight: reload when it comes back to the front.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && view.name === 'list') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });
</script>

{#if view.name === 'list'}
  <BookingList
    {bookings}
    {loadError}
    onRetry={refresh}
    onOpen={(id) => go({ name: 'viewer', id })}
    onAdd={() => go({ name: 'form' })}
    onEdit={(id) => go({ name: 'form', id })}
    onSettings={() => go({ name: 'settings' })}
  />
{:else if view.name === 'form'}
  {#key view.id}
    <BookingForm id={view.id} onDone={() => go({ name: 'list' })} />
  {/key}
{:else if view.name === 'viewer'}
  {#key view.id}
    <QrViewer id={view.id} onClose={() => go({ name: 'list' })} />
  {/key}
{:else}
  <Settings {bookings} onClose={() => go({ name: 'list' })} onChanged={refresh} />
{/if}

{#if intro}<Intro onDone={() => (intro = false)} />{/if}
