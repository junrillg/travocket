<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { getBooking } from '../lib/storage';
  import { safeLink } from '../lib/booking';
  import { resolveProvider } from '../lib/providers';
  import ProviderTile from './ProviderTile.svelte';
  import { keepAwake } from '../lib/wakelock';
  import { buildIcs, downloadIcs, loadReminders } from '../lib/reminders';
  import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
  import type { Booking } from '../lib/types';

  let { id, onClose }: { id: string; onClose: () => void } = $props();

  type Slide = { id: string; label?: string; link?: string; url: string };

  let status = $state<'loading' | 'ready' | 'missing' | 'error'>('loading');
  let booking = $state<Booking>();
  let slides = $state<Slide[]>([]);
  let index = $state(0);
  let strip = $state<HTMLElement>();
  let picker = $state<HTMLElement>();

  $effect(() => {
    picker?.children[index]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  let destroyed = false;
  let release: (() => void) | undefined;

  const link = $derived(safeLink(booking?.link));
  // Slides without a voucher link keep the same height so the QR and picker don't jump while swiping.
  const hasLinks = $derived(slides.some((s) => s.link));

  async function load() {
    status = 'loading';
    try {
      const t = await getBooking(id);
      if (destroyed) return;
      if (!t || t.codes.length === 0) {
        status = 'missing';
        return;
      }
      booking = t;
      slides = t.codes.map((c) => ({ id: c.id, label: c.label, link: safeLink(c.link), url: URL.createObjectURL(c.image) }));
      status = 'ready';
    } catch {
      if (!destroyed) status = 'error';
    }
  }

  onMount(() => {
    // Not awaited: the QR must show immediately, the wake lock can arrive later.
    void keepAwake().then((lock) => {
      if (destroyed) lock();
      else release = lock;
    });
    load();
  });

  onDestroy(() => {
    destroyed = true;
    release?.();
    for (const s of slides) URL.revokeObjectURL(s.url);
  });

  function onScroll(e: Event) {
    const strip = e.currentTarget as HTMLElement;
    if (strip.clientWidth === 0) return;
    index = Math.min(Math.max(Math.round(strip.scrollLeft / strip.clientWidth), 0), slides.length - 1);
  }

  function show(i: number) {
    if (!strip) return;
    index = i;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo({ left: i * strip.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
  }
</script>

<div class="viewer">
  <header>
    <div class="heading">
      {#if booking}<ProviderTile info={resolveProvider(booking)} size="sm" />{/if}
      <div class="titles">
        <h1>{booking?.title ?? ''}</h1>
        {#if booking?.ref}<p class="ref">Booking no. {booking.ref}</p>{/if}
      </div>
    </div>
    {#if booking}
      <button
        class="calendar"
        aria-label="Add to Calendar"
        title="Add to Calendar"
        onclick={() => booking && downloadIcs(buildIcs([booking], loadReminders()))}
      ><CalendarPlus size={24} aria-hidden="true" /></button>
    {/if}
    <button class="close" onclick={onClose}>Close</button>
  </header>

  {#if status === 'ready'}
    <div class="strip" bind:this={strip} onscroll={onScroll}>
      {#each slides as s, i (s.id)}
        <figure class="slide">
          <img src={s.url} alt={s.label || `Voucher ${i + 1} QR code`} />
          {#if s.label}<figcaption>{s.label}</figcaption>{/if}
          {#if s.link}
            <a class="voucher-link" href={s.link} target="_blank" rel="noopener noreferrer">Open voucher link ↗</a>
          {:else if hasLinks}
            <span class="link-slot" aria-hidden="true"></span>
          {/if}
        </figure>
      {/each}
    </div>

    {#if slides.length > 1}
      <nav class="picker" bind:this={picker} aria-label="Vouchers">
        {#each slides as s, i (s.id)}
          <button
            class="chip"
            aria-current={i === index ? 'true' : undefined}
            onclick={() => show(i)}
          >{s.label || `Voucher ${i + 1}`}</button>
        {/each}
      </nav>
    {/if}

    {#if slides.length > 1 || (link && !slides[0]?.link)}
      <footer>
        {#if slides.length > 1}<span class="count">{index + 1} / {slides.length}</span>{/if}
        {#if link && !slides[index]?.link}
          <a class="booking" href={link} target="_blank" rel="noopener noreferrer">Open booking ↗</a>
        {/if}
      </footer>
    {/if}
  {:else}
    <p class="message" role={status === 'loading' ? undefined : 'alert'}>
      {#if status === 'missing'}This booking is no longer on this phone.
      {:else if status === 'error'}Could not open this booking.{/if}
    </p>
    {#if status === 'error'}
      <button class="retry" onclick={load}>Try again</button>
    {/if}
  {/if}
</div>

<style>
  .viewer {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--color-qr-bg);
    color: var(--color-qr-ink);
    color-scheme: light;
    padding:
      var(--safe-top)
      var(--safe-right)
      var(--safe-bottom)
      var(--safe-left);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-1) var(--space-4);
  }
  .heading {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  h1 {
    min-width: 0;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-qr-ink-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .titles {
    min-width: 0;
  }
  .ref {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--color-qr-ink-muted);
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
  }
  button,
  .booking,
  .voucher-link {
    min-height: var(--tap-min);
    min-width: var(--tap-min);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-qr-ink);
    font-weight: var(--weight-bold);
  }
  .calendar {
    flex: none;
    display: grid;
    place-items: center;
    padding: 0;
  }
  button:active,
  .booking:active,
  .voucher-link:active {
    background: var(--color-qr-pressed);
  }
  .viewer :focus-visible {
    box-shadow: 0 0 0 3px var(--color-qr-ink);
  }
  .strip {
    flex: 1;
    min-height: 0;
    display: flex;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .strip::-webkit-scrollbar {
    display: none;
  }
  .slide {
    flex: 0 0 100%;
    min-width: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    scroll-snap-align: center;
    scroll-snap-stop: always;
  }
  img {
    flex: 1;
    min-height: 0;
    width: 100%;
    object-fit: contain;
    object-position: center;
  }
  figcaption {
    padding: var(--space-2) var(--space-4) 0;
    font-size: var(--text-md);
    font-weight: var(--weight-medium);
    text-align: center;
    color: var(--color-qr-ink-muted);
    overflow-wrap: anywhere;
  }
  .picker {
    display: flex;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4) 0;
    overflow-x: auto;
    scrollbar-width: none;
    justify-content: safe center;
  }
  .picker::-webkit-scrollbar {
    display: none;
  }
  .chip {
    flex: 0 0 auto;
    max-width: 14rem;
    padding: 0 var(--space-4);
    border: 1px solid var(--color-qr-ink-muted);
    border-radius: 999px;
    font-weight: var(--weight-medium);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip[aria-current='true'] {
    background: var(--color-qr-ink);
    border-color: var(--color-qr-ink);
    color: var(--color-qr-bg);
    font-weight: var(--weight-bold);
  }
  footer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    min-height: calc(var(--tap-min) + 2 * var(--space-1));
    padding: var(--space-1) var(--space-4);
  }
  .count {
    font-size: var(--text-xs);
    color: var(--color-qr-ink-muted);
  }
  .booking,
  .voucher-link {
    display: inline-flex;
    align-items: center;
    text-decoration: none;
    border: 1px solid var(--color-qr-ink-muted);
  }
  .link-slot {
    flex: none;
    height: calc(var(--tap-min) + var(--space-2));
  }
  .voucher-link {
    margin: var(--space-2) 0 0;
    border-color: var(--color-qr-ink);
    border-radius: 999px;
  }
  .message {
    flex: 1;
    display: grid;
    place-items: center;
    padding: var(--space-5);
    font-size: var(--text-lg);
    text-align: center;
  }
  .retry {
    align-self: center;
    margin-bottom: var(--space-6);
    border: 1px solid var(--color-qr-ink-muted);
  }
</style>
