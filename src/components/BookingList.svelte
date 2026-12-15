<script lang="ts">
  import Settings from '@lucide/svelte/icons/settings';
  import Search from '@lucide/svelte/icons/search';
  import X from '@lucide/svelte/icons/x';
  import Plus from '@lucide/svelte/icons/plus';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Check from '@lucide/svelte/icons/check';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import Undo from '@lucide/svelte/icons/undo-2';
  import Trash from '@lucide/svelte/icons/trash-2';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import type { Booking, BookingStatus, Trip } from '../lib/types';
  import type { Mode } from '../lib/storage';
  import ProviderTile from './ProviderTile.svelte';
  import TripSwitcher from './TripSwitcher.svelte';
  import SwipeRow, { closeSwipe, type SwipeAction } from './SwipeRow.svelte';
  import { resolveProvider } from '../lib/providers';
  import { formatBookingTime } from '../lib/tz';
  import {
    formatDate, formatDay, formatMonth, formatRange, groupBookings, isValidToday, lastDay, needsCheck, nextBookingId, nowHHMM, todayISO,
  } from '../lib/dates';

  let { bookings, loadError, mode, trips, tripId, onRetry, onUpgrade, onOpen, onAdd, onEdit, onDelete, onSetStatus, onSettings, onTrips, onNewTrip }: {
    bookings: Booking[]; // in new storage: only the current trip's
    loadError: boolean;
    mode?: Mode;
    trips: Trip[];
    tripId?: string;
    onTrips: () => void;
    onNewTrip: () => void;
    onRetry: () => void;
    onUpgrade: () => void;
    onOpen: (id: string) => void;
    onAdd: () => void;
    onEdit: (id: string) => void;
    onDelete: (id: string) => void;
    onSetStatus: (id: string, status: BookingStatus | undefined) => void;
    onSettings: () => void;
  } = $props();

  type Tab = 'upcoming' | 'past';
  let tab = $state<Tab>('upcoming');
  let query = $state('');

  // today is re-read whenever the booking list is reloaded (App reloads on return and on resume).
  const view = $derived.by(() => {
    const today = todayISO();
    const q = query.trim().toLowerCase();
    const matches = q
      ? bookings.filter((t) => `${t.title} ${resolveProvider(t).label}`.toLowerCase().includes(q))
      : bookings;
    const { upcoming, past } = groupBookings(matches, today);
    // Past is newest first; group it by the month it ended in.
    const months: { month: string; bookings: Booking[] }[] = [];
    for (const t of past) {
      const month = formatMonth(lastDay(t));
      const last = months[months.length - 1];
      if (last?.month === month) last.bookings.push(t);
      else months.push({ month, bookings: [t] });
    }
    return {
      today,
      now: nowHHMM(),
      nextId: nextBookingId(bookings, today, nowHHMM()),
      upcoming,
      upcomingCount: upcoming.reduce((n, g) => n + g.bookings.length, 0),
      months,
      pastCount: past.length,
    };
  });

  // Arrow keys move between the two tabs (WAI-ARIA tabs pattern).
  let tabEls = $state<Record<Tab, HTMLButtonElement | undefined>>({ upcoming: undefined, past: undefined });
  function tabKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    tab = tab === 'upcoming' ? 'past' : 'upcoming';
    tabEls[tab]?.focus();
  }
  function pick(t: Tab) {
    tab = t;
    closeSwipe();
  }

  const STATUS_LABEL: Record<BookingStatus, string> = { used: 'Used', cancelled: 'Cancelled', rebooked: 'Rebooked' };

  function remove(t: Booking) {
    if (confirm(`Delete "${t.title}"? Its vouchers are deleted too. This cannot be undone.`)) onDelete(t.id);
  }

  // Swipe left: mark Used (or Undo a mark), Edit, Delete.
  const actions = (t: Booking): SwipeAction[] => [
    t.status
      ? { label: 'Undo', aria: `Mark ${t.title} as not used`, icon: Undo, tone: 'neutral', run: () => onSetStatus(t.id, undefined) }
      : { label: 'Used', aria: `Mark ${t.title} as used`, icon: CircleCheck, tone: 'done', run: () => onSetStatus(t.id, 'used') },
    { label: 'Edit', aria: `Edit ${t.title}`, icon: Pencil, tone: 'accent', run: () => onEdit(t.id) },
    { label: 'Delete', aria: `Delete ${t.title}`, icon: Trash, tone: 'danger', run: () => remove(t) },
  ];
</script>

{#snippet row(t: Booking, today: string, nextId?: string)}
  {@const provider = resolveProvider(t)}
  {@const valid = isValidToday(t, today)}
  {@const check = needsCheck(t, today, view.now)}
  <SwipeRow id={t.id} actions={actions(t)} tint={valid && !check} onTap={() => onOpen(t.id)}>
    <ProviderTile info={provider} />
    <span class="text" class:struck={t.status === 'cancelled' || t.status === 'rebooked'}>
      <span class="title">{t.title}</span>
      <span class="meta">
        <span class="provider">{provider.label}</span>
        {#if t.time}<span class="dot" aria-hidden="true"></span><span>{formatBookingTime(t)}</span>{/if}
        {#if t.endDate}<span class="dot" aria-hidden="true"></span><span>{formatRange(t.startDate, t.endDate)}</span>{/if}
      </span>
      {#if valid || t.id === nextId || check || t.status}
        <span class="badges">
          {#if t.status}<span class={`status ${t.status}`}>{#if t.status === 'used'}<Check size={14} aria-hidden="true" />{/if}{STATUS_LABEL[t.status]}</span>
          {:else if check}<span class="ask">Time's up · Used it?</span>
          {:else if valid}<span class="badge">Valid today</span>{/if}
          {#if t.id === nextId}<span class="next">Next up</span>{/if}
        </span>
      {/if}
    </span>
    <ChevronRight class="chev" size={20} aria-hidden="true" />
  </SwipeRow>
{/snippet}

<div class="app-shell">
  <header>
    {#if mode === 'new' && tripId}
      <TripSwitcher name={trips.find((t) => t.id === tripId)?.name ?? ''} onOpen={onTrips} />
    {:else}
      <h1>Bookings</h1>
    {/if}
    <button class="gear" aria-label="Settings" onclick={onSettings}><Settings size={24} aria-hidden="true" /></button>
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

  {#if mode === 'new' && !tripId}
    {#if !loadError}<button class="primary create" onclick={onNewTrip}>Create a trip</button>{/if}
  {:else if bookings.length === 0 && !loadError}
    <section class="empty">
      <h2>No bookings yet</h2>
      <p>Add a booking and its voucher QR codes. It stays on this phone and works offline.</p>
      <button class="primary" onclick={onAdd}>Add booking</button>
    </section>
  {:else if bookings.length > 0}
    <label class="search">
      <Search size={20} aria-hidden="true" />
      <span class="visually-hidden">Search bookings</span>
      <input type="search" placeholder="Search bookings" bind:value={query} enterkeyhint="search" autocomplete="off" />
      {#if query}
        <button class="clear" aria-label="Clear search" onclick={() => (query = '')}><X size={18} aria-hidden="true" /></button>
      {/if}
    </label>

    <div class="tabs" role="tablist" aria-label="Bookings">
      {#each [['upcoming', 'Upcoming', view.upcomingCount], ['past', 'Past', view.pastCount]] as const as [key, label, count] (key)}
        <button
          bind:this={tabEls[key]}
          role="tab"
          id={`tab-${key}`}
          aria-selected={tab === key}
          aria-controls="tab-panel"
          tabindex={tab === key ? 0 : -1}
          onclick={() => pick(key)}
          onkeydown={tabKey}
        >
          {label}<span class="count">{count}</span>
        </button>
      {/each}
    </div>

    <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      {#if tab === 'upcoming'}
        {#each view.upcoming as group (group.date)}
          {@const day = formatDay(group.date, view.today)}
          <section>
            <h2>
              {day}
              {#if day === 'Today' || day === 'Tomorrow'}<span class="date">{formatDate(group.date)}</span>{/if}
            </h2>
            <ul>
              {#each group.bookings as t (t.id)}{@render row(t, view.today, view.nextId)}{/each}
            </ul>
          </section>
        {:else}
          <p class="none">
            {#if query}No upcoming bookings match “{query.trim()}”.
            {:else}No upcoming bookings in this trip.{#if view.pastCount > 0}
                <button class="link" onclick={() => pick('past')}>See past bookings</button>{/if}
            {/if}
          </p>
        {/each}
      {:else}
        {#each view.months as group (group.month)}
          <section>
            <h2>{group.month}</h2>
            <ul class="past">
              {#each group.bookings as t (t.id)}{@render row(t, view.today, view.nextId)}{/each}
            </ul>
          </section>
        {:else}
          <p class="none">
            {#if query}No past bookings match “{query.trim()}”.{:else}Nothing here yet. A booking moves here once it ends or you mark it used, cancelled or rebooked.{/if}
          </p>
        {/each}
      {/if}
      {#if (tab === 'upcoming' ? view.upcomingCount : view.pastCount) > 0}
        <p class="hint">Swipe a booking left to mark it used, edit or delete it.</p>
      {/if}
    </div>

    <div class="dock">
      <button class="primary add" onclick={onAdd}><Plus size={22} aria-hidden="true" />Add booking</button>
    </div>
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
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    font-size: var(--text-md);
    font-weight: var(--weight-bold);
    margin: var(--space-5) 0 var(--space-2);
  }
  .date {
    font-size: var(--text-sm);
    font-weight: var(--weight-regular);
    color: var(--color-ink-muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-3);
  }
  button {
    border: 0;
    background: none;
    text-align: left;
  }

  /* ---- Header gear ---- */
  .gear {
    flex: none; /* a long trip name ellipsizes instead of squeezing the gear */
    display: grid;
    place-items: center;
    width: var(--tap-min);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-raised);
  }
  .gear:active {
    background: var(--color-pressed);
  }

  /* ---- Search ---- */
  .search {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    padding: 0 var(--space-1) 0 var(--space-3);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    color: var(--color-ink-muted);
    transition: border-color var(--duration) var(--ease-out), box-shadow var(--duration) var(--ease-out);
  }
  .search:focus-within {
    border-color: var(--color-accent);
    box-shadow: var(--focus-ring);
  }
  .search input {
    flex: 1;
    min-width: 0;
    min-height: var(--tap-min);
    border: 0;
    background: none;
    color: var(--color-ink);
    outline: none;
    -webkit-appearance: none;
    appearance: none;
  }
  .search input:focus-visible {
    box-shadow: none; /* the field draws the ring */
  }
  .search input::placeholder {
    color: var(--color-ink-muted);
  }
  .search input::-webkit-search-cancel-button {
    display: none; /* our own clear button is bigger */
  }
  .clear {
    display: grid;
    place-items: center;
    width: var(--tap-min);
    border-radius: var(--radius-pill);
    color: var(--color-ink-muted);
  }

  /* ---- Tabs ---- */
  .tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    margin-top: var(--space-3);
    border-bottom: 1px solid var(--color-border);
  }
  [role='tab'] {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    color: var(--color-ink-muted);
    font-weight: var(--weight-medium);
    text-align: center;
  }
  [role='tab']::after {
    content: '';
    position: absolute;
    left: 20%;
    right: 20%;
    bottom: -1px;
    height: 3px;
    border-radius: 3px 3px 0 0;
    background: var(--color-accent);
    transform: scaleX(0);
    transition: transform var(--duration) var(--ease-out);
  }
  [role='tab'][aria-selected='true'] {
    color: var(--color-ink);
    font-weight: var(--weight-bold);
  }
  [role='tab'][aria-selected='true']::after {
    transform: scaleX(1);
  }
  [role='tab']:focus-visible {
    border-radius: var(--radius-md);
  }
  .count {
    min-width: 1.5rem;
    padding: 0 var(--space-2);
    border-radius: var(--radius-pill);
    background: var(--color-pressed);
    color: var(--color-ink-muted);
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    line-height: 1.5rem;
  }
  [aria-selected='true'] .count {
    background: var(--color-accent-soft);
    color: var(--color-accent);
  }

  /* ---- Rows (the card itself is SwipeRow's) ---- */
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
    align-items: center;
    gap: var(--space-1) var(--space-2);
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }
  .provider {
    font-weight: var(--weight-medium);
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
  .badge,
  .next {
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    border-radius: var(--radius-pill);
    padding: 0.125rem var(--space-3);
  }
  .badge {
    background: var(--color-today);
    color: var(--color-on-today);
  }
  .next {
    background: var(--color-accent-soft);
    color: var(--color-accent);
  }
  .ask,
  .status {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    border-radius: var(--radius-pill);
    padding: 0.125rem var(--space-3);
  }
  .ask {
    background: var(--color-check-soft);
    color: var(--color-check);
  }
  .status {
    background: var(--color-pressed);
    color: var(--color-ink-muted);
  }
  .status.used {
    background: var(--color-today-soft);
    color: var(--color-today);
  }
  /* Cancelled or rebooked: the booking no longer holds, so its title is struck through. */
  .struck .title {
    text-decoration: line-through;
    text-decoration-thickness: 2px;
    color: var(--color-ink-muted);
  }
  .app-shell :global(.chev) {
    flex: none;
    color: var(--color-border-strong);
  }
  /* Past bookings step back so the eye lands on what is still to come. */
  .past :global(.tile),
  .past .title {
    opacity: 0.72;
  }

  .none {
    margin-top: var(--space-6);
    text-align: center;
    color: var(--color-ink-muted);
  }
  .link {
    display: block;
    margin: var(--space-2) auto 0;
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-accent);
    font-weight: var(--weight-bold);
  }
  .hint {
    margin-top: var(--space-5);
    text-align: center;
    font-size: var(--text-xs);
    color: var(--color-ink-muted);
  }

  /* ---- Bottom dock: Add booking stays under the thumb ---- */
  #tab-panel {
    padding-bottom: calc(var(--tap-primary) + var(--space-6));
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
  .dock .add {
    pointer-events: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    box-shadow: var(--shadow-raised);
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
  .create {
    display: block;
    width: 100%;
    min-height: calc(var(--tap-primary) * 2);
    margin-top: var(--space-6);
    font-size: var(--text-lg);
  }
  .empty {
    display: grid;
    gap: var(--space-3);
    justify-items: start;
    margin-top: var(--space-6);
  }
  .empty h2 {
    margin: 0;
    font-size: var(--text-xl);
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
    filter: brightness(0.85);
  }
  .load-error {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: var(--color-danger-soft);
    color: var(--color-danger);
    border-radius: var(--radius-md);
    font-weight: var(--weight-medium);
  }
  .retry {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-danger);
    font-weight: var(--weight-bold);
  }
</style>
