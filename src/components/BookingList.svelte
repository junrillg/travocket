<script lang="ts">
  import type { Booking } from '../lib/types';
  import type { Mode } from '../lib/storage';
  import ProviderTile from './ProviderTile.svelte';
  import { resolveProvider } from '../lib/providers';
  import { formatBookingTime } from '../lib/tz';
  import { formatDay, formatRange, groupBookings, isValidToday, nextBookingId, nowHHMM, todayISO } from '../lib/dates';

  let { bookings, loadError, mode, onRetry, onUpgrade, onOpen, onAdd, onEdit, onSettings }: {
    bookings: Booking[];
    loadError: boolean;
    mode?: Mode;
    onRetry: () => void;
    onUpgrade: () => void;
    onOpen: (id: string) => void;
    onAdd: () => void;
    onEdit: (id: string) => void;
    onSettings: () => void;
  } = $props();

  // today is re-read whenever the booking list is reloaded (App reloads on return and on resume).
  const view = $derived.by(() => {
    const today = todayISO();
    return { today, nextId: nextBookingId(bookings, today, nowHHMM()), ...groupBookings(bookings, today) };
  });
</script>

{#snippet row(t: Booking, today: string, nextId?: string)}
  {@const provider = resolveProvider(t)}
  <li class="row" class:today={isValidToday(t, today)}>
    <button class="open" onclick={() => onOpen(t.id)}>
      <ProviderTile info={provider} />
      <span class="text">
        <span class="title">{t.title}</span>
        <span class="meta">
          <span class="provider">{provider.label}</span>
          {#if t.time}<span>{formatBookingTime(t)}</span>{/if}
          {#if t.id === nextId}<span class="next">Next</span>{/if}
          {#if t.endDate}<span>{formatRange(t.startDate, t.endDate)}</span>{/if}
        </span>
        {#if isValidToday(t, today)}<span class="badge">Valid today</span>{/if}
      </span>
    </button>
    <button class="edit" aria-label={`Edit ${t.title}`} onclick={() => onEdit(t.id)}>Edit</button>
  </li>
{/snippet}

<div class="app-shell">
  <header>
    <h1>Bookings</h1>
    <button class="plain" onclick={onSettings}>Settings</button>
  </header>

  {#if mode === 'old'}
    <div class="banner">
      <p>Upgrade storage to group bookings into trips</p>
      <button class="upgrade" onclick={onUpgrade}>Upgrade</button>
    </div>
  {/if}

  {#if loadError}
    <div class="load-error" role="alert">
      <p>Could not load your bookings.</p>
      <button class="retry" onclick={onRetry}>Try again</button>
    </div>
  {/if}

  {#if bookings.length === 0 && !loadError}
    <section class="empty">
      <h2>No bookings yet</h2>
      <p>Add a booking and its voucher QR codes. It stays on this phone and works offline.</p>
      <button class="primary" onclick={onAdd}>Add booking</button>
    </section>
  {:else if bookings.length > 0}
    {#each view.upcoming as group (group.date)}
      <section>
        <h2>{formatDay(group.date, view.today)}</h2>
        <ul>
          {#each group.bookings as t (t.id)}{@render row(t, view.today, view.nextId)}{/each}
        </ul>
      </section>
    {/each}

    {#if view.past.length > 0}
      <details class="past">
        <summary>Past ({view.past.length})</summary>
        <ul>
          {#each view.past as t (t.id)}{@render row(t, view.today, view.nextId)}{/each}
        </ul>
      </details>
    {/if}

    <button class="primary add" onclick={onAdd}>Add booking</button>
  {/if}
</div>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  h1 {
    font-size: var(--text-2xl);
    font-weight: var(--weight-bold);
  }
  h2 {
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
    margin: var(--space-5) 0 var(--space-2);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-2);
  }
  .row {
    display: flex;
    align-items: stretch;
    background: var(--color-surface);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-raised);
    overflow: hidden;
  }
  .row.today {
    background: var(--color-today-soft);
  }
  button {
    border: 0;
    background: none;
    text-align: left;
  }
  button:active {
    background: var(--color-pressed);
  }
  /* .row clips overflow (rounded corners), so draw the ring inside the button. */
  .row button:focus-visible {
    outline-offset: -3px;
    box-shadow: inset var(--focus-ring);
  }
  .open {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: var(--space-1);
    justify-items: start;
  }
  .title {
    font-size: var(--text-lg);
    font-weight: var(--weight-bold);
    line-height: var(--leading-tight);
    overflow-wrap: anywhere;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }
  .provider {
    font-weight: var(--weight-medium);
  }
  .badge {
    background: var(--color-today);
    color: var(--color-on-today);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    border-radius: var(--radius-pill);
    padding: 0 var(--space-3);
  }
  .next {
    background: var(--color-accent-soft);
    color: var(--color-accent);
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    border-radius: var(--radius-pill);
    padding: 0 var(--space-2);
  }
  .edit {
    min-width: var(--tap-min);
    padding: 0 var(--space-4);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-accent);
    text-align: center;
    border-left: 1px solid var(--color-border);
  }
  .plain {
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-accent);
    font-weight: var(--weight-medium);
  }
  .primary {
    min-height: var(--tap-primary);
    padding: 0 var(--space-5);
    border-radius: var(--radius-md);
    background: var(--color-accent);
    color: var(--color-on-accent);
    font-weight: var(--weight-bold);
    text-align: center;
  }
  .primary:active {
    background: var(--color-accent);
    filter: brightness(0.85);
  }
  .add {
    display: block;
    width: 100%;
    margin-top: var(--space-5);
  }
  .empty {
    display: grid;
    gap: var(--space-3);
    justify-items: start;
    margin-top: var(--space-6);
  }
  .empty h2 {
    margin: 0;
  }
  .empty p {
    color: var(--color-ink-muted);
  }
  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: var(--color-accent-soft);
    border-radius: var(--radius-md);
    font-weight: var(--weight-medium);
  }
  .banner p {
    margin: 0;
  }
  .upgrade {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 var(--space-4);
    border-radius: var(--radius-md);
    background: var(--color-accent);
    color: var(--color-on-accent);
    font-weight: var(--weight-bold);
    text-align: center;
  }
  .upgrade:active {
    background: var(--color-accent);
    filter: brightness(0.85);
  }
  .load-error {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: var(--color-danger-soft);
    color: var(--color-danger);
    border-radius: var(--radius-md);
    font-weight: var(--weight-medium);
  }
  .load-error p {
    margin: 0;
  }
  .retry {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-danger);
    font-weight: var(--weight-bold);
  }
  .past {
    margin-top: var(--space-5);
  }
  .past summary {
    min-height: var(--tap-min);
    display: flex;
    align-items: center;
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
    cursor: pointer;
  }
  .past summary:active {
    background: var(--color-pressed);
  }
  .past ul {
    margin-top: var(--space-2);
  }
</style>
