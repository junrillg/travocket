<script lang="ts">
  // Header title in new storage: the current trip's name; tap lists every trip plus New trip and Edit trip.
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Check from '@lucide/svelte/icons/check';
  import type { Trip } from '../lib/types';

  let { trips, tripId, onSelect, onNew, onEdit }: {
    trips: Trip[];
    tripId: string;
    onSelect: (id: string) => void;
    onNew: () => void;
    onEdit: () => void;
  } = $props();

  const current = $derived(trips.find((t) => t.id === tripId));
  const sorted = $derived([...trips].sort((a, b) => b.createdAt - a.createdAt));
  let menu = $state<HTMLDialogElement>();

  // A tap on the dimmed backdrop lands on the dialog itself, outside its box.
  function closeOnBackdrop(e: MouseEvent) {
    if (e.target !== menu) return;
    const r = menu.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) menu.close();
  }

  // Close the menu first so the next dialog opens on its own.
  const then = (action: () => void) => () => {
    menu?.close();
    action();
  };
</script>

<h1>
  <button class="switcher" aria-haspopup="dialog" onclick={() => menu?.showModal()}>
    <span class="label">{current?.name}</span><ChevronDown size={22} aria-hidden="true" />
  </button>
</h1>

<dialog bind:this={menu} aria-labelledby="trips-title" onclick={closeOnBackdrop}>
  <h2 id="trips-title">Trips</h2>
  <ul>
    {#each sorted as t (t.id)}
      <li>
        <button class="trip" aria-current={t.id === tripId ? 'true' : undefined} onclick={then(() => onSelect(t.id))}>
          <span class="name">{t.name}</span>
          {#if t.id === tripId}<Check size={20} aria-hidden="true" />{/if}
        </button>
      </li>
    {/each}
  </ul>
  <div class="dialog-actions">
    <button class="btn-plain" onclick={then(onEdit)}>Edit trip</button>
    <button class="btn-primary" onclick={then(onNew)}>New trip</button>
  </div>
</dialog>

<style>
  h1 {
    flex: 1;
    min-width: 0;
    font-size: var(--text-lg); /* smaller than the old "Bookings" title: "September 2026 Trip" fits beside Settings at 390px */
    font-weight: var(--weight-bold);
  }
  /* One line: a long name ends in an ellipsis and the chevron always stays visible. */
  .switcher {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    font-weight: inherit;
    text-align: left;
  }
  .switcher:active {
    background: var(--color-pressed);
  }
  .label {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .switcher :global(svg) {
    flex: none;
    color: var(--color-accent);
  }
  .name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  ul {
    list-style: none;
    margin: var(--space-3) 0 var(--space-4);
    padding: 0;
    display: grid;
    gap: var(--space-1);
  }
  .trip {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    font-weight: var(--weight-medium);
    text-align: left;
  }
  .trip[aria-current] {
    background: var(--color-accent-soft);
    color: var(--color-accent);
    font-weight: var(--weight-bold);
  }
</style>
