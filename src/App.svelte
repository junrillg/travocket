<script module lang="ts">
  // App remounts whenever the window crosses 768px; the intro plays once per page load, not per mount.
  let introPlayed = false;
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import TicketForm from './components/TicketForm.svelte';
  import QrViewer from './components/QrViewer.svelte';
  import TicketList from './components/TicketList.svelte';
  import Settings from './components/Settings.svelte';
  import Intro from './components/Intro.svelte';
  import { listTickets } from './lib/storage';
  import type { Ticket } from './lib/types';

  type View =
    | { name: 'list' }
    | { name: 'form'; id?: string }
    | { name: 'viewer'; id: string }
    | { name: 'settings' };

  let view = $state<View>({ name: 'list' });
  let tickets = $state<Ticket[]>([]);
  let loadError = $state(false);
  // Once per page load (module flag survives remounts), never under reduced motion, gone on the first navigation.
  let intro = $state(!introPlayed && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  introPlayed = true;

  async function refresh() {
    try {
      tickets = await listTickets();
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
    refresh();
    // A home-screen app can stay open past midnight: reload when it comes back to the front.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && view.name === 'list') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });
</script>

{#if view.name === 'list'}
  <TicketList
    {tickets}
    {loadError}
    onRetry={refresh}
    onOpen={(id) => go({ name: 'viewer', id })}
    onAdd={() => go({ name: 'form' })}
    onEdit={(id) => go({ name: 'form', id })}
    onSettings={() => go({ name: 'settings' })}
  />
{:else if view.name === 'form'}
  {#key view.id}
    <TicketForm id={view.id} onDone={() => go({ name: 'list' })} />
  {/key}
{:else if view.name === 'viewer'}
  {#key view.id}
    <QrViewer id={view.id} onClose={() => go({ name: 'list' })} />
  {/key}
{:else}
  <Settings {tickets} onClose={() => go({ name: 'list' })} onChanged={refresh} />
{/if}

{#if intro}<Intro onDone={() => (intro = false)} />{/if}
