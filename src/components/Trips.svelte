<script lang="ts">
  // Every trip, on now and upcoming first, then past. Tap opens a trip; swipe left to rename or delete it.
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash from '@lucide/svelte/icons/trash-2';
  import Luggage from '@lucide/svelte/icons/luggage';
  import SwipeRow, { type SwipeAction } from './SwipeRow.svelte';
  import { formatRange, formatShortDay } from '../lib/dates';
  import type { TripSummary } from '../lib/trips';

  let { summaries, currentId, onSelect, onNew, onEdit, onDelete, onBack }: {
    summaries: TripSummary[];
    currentId?: string;
    onSelect: (id: string) => void;
    onNew: () => void;
    onEdit: (id: string) => void;
    onDelete: (id: string) => void;
    onBack: () => void;
  } = $props();

  const active = $derived(summaries.filter((s) => s.state !== 'past'));
  const past = $derived(summaries.filter((s) => s.state === 'past'));

  const month = new Intl.DateTimeFormat(undefined, { month: 'short' });
  const parts = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return { mon: month.format(new Date(y, m - 1, d)), day: d };
  };
  const STATE = { now: 'On now', upcoming: 'Upcoming', past: 'Past', empty: 'No bookings yet' } as const;

  const actions = (s: TripSummary): SwipeAction[] => [
    { label: 'Rename', aria: `Rename ${s.trip.name}`, icon: Pencil, tone: 'accent', run: () => onEdit(s.trip.id) },
    { label: 'Delete', aria: `Delete ${s.trip.name}`, icon: Trash, tone: 'danger', run: () => onDelete(s.trip.id) },
  ];
</script>

{#snippet trip(s: TripSummary)}
  <SwipeRow id={s.trip.id} actions={actions(s)} onTap={() => onSelect(s.trip.id)}>
    {#if s.start}
      {@const p = parts(s.start)}
      <span class="cal" class:dim={s.state === 'past'} aria-hidden="true"><span class="mon">{p.mon}</span><span class="day">{p.day}</span></span>
    {:else}
      <span class="cal empty" aria-hidden="true"><Luggage size={20} /></span>
    {/if}
    <span class="text">
      <span class="name">{s.trip.name}</span>
      <span class="meta">
        {#if s.start && s.end}<span>{s.start === s.end ? formatShortDay(s.start) : formatRange(s.start, s.end)}</span><span class="dot" aria-hidden="true"></span>{/if}
        <span>{s.count === 0 ? STATE.empty : s.count === 1 ? '1 booking' : `${s.count} bookings`}</span>
      </span>
      {#if s.state === 'now' || s.trip.id === currentId}
        <span class="badges">
          {#if s.state === 'now'}<span class="on">{STATE.now}</span>{/if}
          {#if s.trip.id === currentId}<span class="viewing">Viewing</span>{/if}
        </span>
      {/if}
    </span>
    <ChevronRight class="chev" size={20} aria-hidden="true" />
  </SwipeRow>
{/snippet}

<div class="app-shell">
  <header>
    {#if currentId}
      <button class="back" onclick={onBack}><ChevronLeft size={24} aria-hidden="true" />Bookings</button>
    {/if}
    <h1>Trips</h1>
  </header>

  {#if summaries.length === 0}
    <section class="empty">
      <h2>No trips yet</h2>
      <p>A trip holds the bookings for one journey, like “December 2026 Trip”.</p>
    </section>
  {:else}
    {#if active.length}
      <section>
        <h2>On now and upcoming</h2>
        <ul>{#each active as s (s.trip.id)}{@render trip(s)}{/each}</ul>
      </section>
    {/if}
    {#if past.length}
      <section>
        <h2>Past trips</h2>
        <ul class="past">{#each past as s (s.trip.id)}{@render trip(s)}{/each}</ul>
      </section>
    {/if}
    <p class="hint">Swipe a trip left to rename or delete it.</p>
  {/if}

  <div class="dock">
    <button class="primary add" onclick={onNew}><Plus size={22} aria-hidden="true" />New trip</button>
  </div>
</div>

<style>
  .app-shell {
    padding-bottom: calc(var(--tap-primary) + var(--space-7) + var(--safe-bottom));
  }
  header {
    display: grid;
    gap: var(--space-2);
    justify-items: start;
    margin-bottom: var(--space-2);
  }
  h1 {
    font-size: var(--text-2xl);
    font-weight: var(--weight-bold);
  }
  .back {
    display: inline-flex;
    align-items: center;
    min-height: var(--tap-min);
    margin-left: calc(var(--space-2) * -1);
    padding: 0 var(--space-2) 0 0;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-accent);
    font-weight: var(--weight-medium);
  }
  .back:active {
    background: var(--color-pressed);
  }
  h2 {
    font-size: var(--text-md);
    font-weight: var(--weight-bold);
    margin: var(--space-5) 0 var(--space-2);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-3);
  }

  /* A calendar leaf: the trip's first day at a glance. */
  .cal {
    flex: none;
    display: grid;
    place-items: center;
    align-content: center;
    width: 48px;
    height: 52px;
    border-radius: var(--tile-radius);
    background: var(--color-accent-soft);
    color: var(--color-accent);
    line-height: 1;
  }
  .cal.dim {
    background: var(--color-pressed);
    color: var(--color-ink-muted);
  }
  .cal.empty {
    color: var(--color-ink-muted);
    background: var(--color-pressed);
  }
  .cal :global(svg) {
    display: block;
  }
  .mon {
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .day {
    margin-top: 2px;
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
    font-variant-numeric: tabular-nums;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: var(--space-1);
    justify-items: start;
  }
  .name {
    font-size: var(--text-lg);
    font-weight: var(--weight-bold);
    line-height: var(--leading-tight);
    overflow-wrap: anywhere;
  }
  .past .name {
    color: var(--color-ink-muted);
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }
  .dot {
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: currentColor;
  }
  .badges {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-1);
  }
  .on,
  .viewing {
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    border-radius: var(--radius-pill);
    padding: 0.125rem var(--space-3);
  }
  .on {
    background: var(--color-today);
    color: var(--color-on-today);
  }
  .viewing {
    background: var(--color-accent-soft);
    color: var(--color-accent);
  }
  .app-shell :global(.chev) {
    flex: none;
    color: var(--color-border-strong);
  }
  .hint {
    margin-top: var(--space-5);
    text-align: center;
    font-size: var(--text-xs);
    color: var(--color-ink-muted);
  }
  .empty {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-6);
  }
  .empty h2 {
    margin: 0;
    font-size: var(--text-xl);
  }
  .empty p {
    color: var(--color-ink-muted);
  }

  .dock {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: var(--space-5) calc(var(--safe-right) + var(--space-4)) calc(var(--safe-bottom) + var(--space-4)) calc(var(--safe-left) + var(--space-4));
    background: linear-gradient(to bottom, transparent, var(--color-bg) 40%);
    pointer-events: none;
  }
  .add {
    pointer-events: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--tap-primary);
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-accent);
    color: var(--color-on-accent);
    font-weight: var(--weight-bold);
    box-shadow: var(--shadow-raised);
  }
  .add:active {
    filter: brightness(0.85);
  }
</style>
