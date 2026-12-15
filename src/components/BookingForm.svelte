<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Check from '@lucide/svelte/icons/check';
  import Cropper from './Cropper.svelte';
  import ProviderTile from './ProviderTile.svelte';
  import { ICONS } from '../lib/icons';
  import {
    BOOKING_PRESETS, DEFAULT_SWATCH, ICON_KEYS, ICON_LABELS, SWATCHES, TRANSPORT_PRESETS,
    findPreset, glyphOn, resolveProvider,
  } from '../lib/providers';
  import { deleteBooking, getBooking, saveBooking } from '../lib/storage';
  import { loadLabels } from '../lib/labels';
  import { newId, validateBooking } from '../lib/booking';
  import { loadImage } from '../lib/image';
  import { TRAVEL_ZONES, deviceZone, zoneLabel } from '../lib/tz';
  import type { Booking, BookingStatus, Trip } from '../lib/types';
  import type { Mode } from '../lib/storage';

  let { id, trips, tripId, mode, onDone }: {
    id?: string;
    trips: Trip[];
    tripId?: string;
    mode?: Mode;
    onDone: (savedTripId?: string) => void;
  } = $props();

  interface CodeRow { id: string; label: string; link: string; image: Blob; url: string }
  const quickLabels = loadLabels();

  // The form only reads `id` once: App re-mounts it per screen.
  // svelte-ignore state_referenced_locally
  const editing = id !== undefined;
  // The Trip select exists in new storage only; in old storage a save leaves the record's tripId as it was.
  // svelte-ignore state_referenced_locally
  const picker = mode === 'new';
  // svelte-ignore state_referenced_locally
  let selectedTrip = $state<string | undefined>(picker ? tripId : undefined);
  let status = $state<BookingStatus | ''>('');
  let loaded = $state(!editing);
  let notFound = $state(false);
  let loadFailed = $state(false);
  let createdAt = Date.now();

  let title = $state('');
  // Provider: a preset name, 'custom', or '' (not picked yet).
  const CUSTOM = 'custom';
  let choice = $state('');
  let customName = $state('');
  // undefined = not picked: an old free-text booking keeps its neutral tile until the user picks.
  let customIcon = $state<string | undefined>('ticket');
  let customColor = $state<string | undefined>(DEFAULT_SWATCH);
  const customTile = $derived(resolveProvider({ provider: '', providerIcon: customIcon, providerColor: customColor }));
  let startDate = $state('');
  let endDate = $state('');
  let time = $state('');
  let tz = $state(''); // '' = the phone's zone
  const phoneZone = deviceZone();
  let link = $state('');
  let ref = $state('');
  let note = $state('');
  let rows = $state<CodeRow[]>([]);

  let errors = $state<string[]>([]);
  let codeError = $state('');
  let saving = $state(false);
  // The picked screenshot, while the cropper is open. Closed after crop, cancel or leaving.
  let pending = $state.raw<ImageBitmap | null>(null);
  let fileInput = $state<HTMLInputElement>();

  const toRow = (image: Blob, label = ''): CodeRow => ({
    id: newId(), label, link: '', image, url: URL.createObjectURL(image),
  });

  onMount(async () => {
    if (id === undefined) return;
    let t: Booking | undefined;
    try {
      t = await getBooking(id);
    } catch {
      loadFailed = true;
      loaded = true;
      return;
    }
    if (t) {
      createdAt = t.createdAt;
      selectedTrip = t.tripId ?? selectedTrip; // editing keeps the booking's own trip
      title = t.title;
      const preset = findPreset(t.provider);
      if (preset) {
        choice = preset.name;
      } else {
        choice = CUSTOM;
        customName = t.provider;
        customIcon = t.providerIcon;
        customColor = t.providerColor;
      }
      startDate = t.startDate;
      endDate = t.endDate ?? '';
      time = t.time ?? '';
      tz = t.tz ?? '';
      status = t.status ?? '';
      link = t.link ?? '';
      ref = t.ref ?? '';
      note = t.note ?? '';
      rows = t.codes.map((c) => ({ id: c.id, label: c.label ?? '', link: c.link ?? '', image: c.image, url: URL.createObjectURL(c.image) }));
    } else {
      notFound = true;
    }
    loaded = true;
  });

  onDestroy(() => {
    pending?.close();
    for (const r of rows) URL.revokeObjectURL(r.url);
  });

  async function picked(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // so picking the same file again still fires
    if (!file) return;
    codeError = '';
    try {
      pending = await loadImage(file);
    } catch (err) {
      codeError = err instanceof Error ? err.message : 'Could not read that image';
    }
  }

  function closePending() {
    pending?.close();
    pending = null;
  }

  function cropped(blob: Blob) {
    rows.push(toRow(blob));
    closePending();
  }

  function removeRow(i: number) {
    if (!confirm(`Remove voucher ${i + 1}? It is deleted when you save.`)) return;
    URL.revokeObjectURL(rows[i].url);
    rows.splice(i, 1);
  }

  function swap(i: number, j: number) {
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }

  const opt = (s: string) => s.trim() || undefined;

  async function save() {
    if (saving) return;
    const booking: Booking = {
      id: id ?? newId(),
      title: title.trim(),
      provider: choice === CUSTOM ? customName.trim() : choice,
      providerIcon: choice === CUSTOM ? customIcon : undefined,
      providerColor: choice === CUSTOM ? customColor : undefined,
      startDate,
      endDate: opt(endDate),
      time: opt(time),
      tz: opt(time) && tz ? tz : undefined,
      ref: opt(ref),
      link: opt(link),
      note: opt(note),
      codes: rows.map((r) => ({ id: r.id, label: opt(r.label), link: opt(r.link), image: r.image })),
      createdAt,
      ...(status && { status }),
      ...(selectedTrip && { tripId: selectedTrip }),
    };
    errors = validateBooking(booking);
    if (errors.length > 0) return;
    saving = true;
    try {
      await saveBooking(booking);
      onDone(picker ? selectedTrip : undefined);
    } catch (e) {
      errors = [e instanceof Error && e.message === 'Pick a trip' ? 'Pick a trip.' : 'Could not save. The phone storage may be full.'];
      saving = false;
    }
  }

  async function remove() {
    if (id === undefined || !confirm(`Delete "${title.trim() || 'this booking'}"? This cannot be undone.`)) return;
    try {
      await deleteBooking(id);
      onDone();
    } catch {
      errors = ['Could not delete. Try again.'];
    }
  }
</script>

{#snippet option(value: string, label: string)}
  <label class="option">
    <input class="visually-hidden" type="radio" name="provider" {value} bind:group={choice} />
    <ProviderTile info={value === CUSTOM ? customTile : resolveProvider({ provider: value })} />
    <span class="option-name">{label}</span>
    <span class="tick" aria-hidden="true"><Check /></span>
  </label>
{/snippet}

<div class="app-shell" inert={pending !== null}>
  <header>
    <h1>{editing ? 'Edit booking' : 'Add booking'}</h1>
    <button class="plain" onclick={() => onDone()}>Cancel</button>
  </header>

  {#if loadFailed}
    <p class="error" role="alert">Could not open this booking. Cancel and try again.</p>
  {:else if notFound}
    <p class="muted">This booking no longer exists.</p>
  {:else if loaded}
    <form
      novalidate
      onsubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label class="field">
        <span>Title</span>
        <input type="text" bind:value={title} autocomplete="off" />
      </label>

      {#if picker}
        <label class="field">
          <span>Trip</span>
          <select bind:value={selectedTrip}>
            {#each trips as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
          </select>
        </label>
      {/if}

      <fieldset class="picker">
        <legend>Provider</legend>

        <p class="group-label" id="group-booking">Booking platforms</p>
        <div class="options" role="group" aria-labelledby="group-booking">
          {#each BOOKING_PRESETS as p (p.name)}{@render option(p.name, p.name)}{/each}
        </div>

        <p class="group-label" id="group-transport">Transport</p>
        <div class="options" role="group" aria-labelledby="group-transport">
          {#each TRANSPORT_PRESETS as p (p.name)}{@render option(p.name, p.name)}{/each}
        </div>

        <p class="group-label" id="group-custom">Custom</p>
        <div class="options" role="group" aria-labelledby="group-custom">
          {@render option(CUSTOM, 'Other')}
        </div>

        {#if choice === CUSTOM}
          <div class="custom">
            <label class="field">
              <span>Provider name</span>
              <input type="text" bind:value={customName} autocomplete="off" />
            </label>

            <fieldset class="sub">
              <legend>Icon</legend>
              <div class="icons" style:--tile-bg-selected={customTile.bg} style:--tile-fg-selected={customTile.fg}>
                {#each ICON_KEYS as k (k)}
                  {@const Icon = ICONS[k]}
                  <label class="icon-option" title={ICON_LABELS[k]}>
                    <input class="visually-hidden" type="radio" name="provider-icon" value={k} bind:group={customIcon} aria-label={ICON_LABELS[k]} />
                    <Icon aria-hidden="true" />
                  </label>
                {/each}
              </div>
            </fieldset>

            <fieldset class="sub">
              <legend>Colour</legend>
              <div class="swatches">
                {#each SWATCHES as sw (sw.key)}
                  <label class="swatch" style:--swatch={sw.bg} style:--swatch-fg={glyphOn(sw.bg)}>
                    <input class="visually-hidden" type="radio" name="provider-color" value={sw.key} bind:group={customColor} aria-label={sw.label} />
                    <Check aria-hidden="true" />
                  </label>
                {/each}
              </div>
            </fieldset>
          </div>
        {/if}
      </fieldset>

      <label class="field">
        <span>Booking number (optional)</span>
        <input type="text" bind:value={ref} autocomplete="off" autocapitalize="characters" spellcheck="false" />
      </label>

      <div class="pair">
        <label class="field">
          <span>Date</span>
          <input type="date" bind:value={startDate} />
        </label>
        <label class="field">
          <span>End date (optional)</span>
          <input type="date" bind:value={endDate} />
        </label>
      </div>

      <div class="pair">
        <label class="field">
          <span>Time (optional)</span>
          <input type="time" bind:value={time} />
        </label>
        {#if time}
          <label class="field">
            <span>Time zone</span>
            <select bind:value={tz}>
              <option value="">Phone's time zone ({phoneZone})</option>
              {#if tz && !(TRAVEL_ZONES as readonly string[]).includes(tz)}<option value={tz}>{zoneLabel(tz)}</option>{/if}
              {#each TRAVEL_ZONES as z (z)}<option value={z}>{zoneLabel(z)}</option>{/each}
            </select>
          </label>
        {/if}
      </div>

      {#if editing}
        <label class="field">
          <span>Status</span>
          <select bind:value={status}>
            <option value="">Not used yet</option>
            <option value="used">Used</option>
            <option value="cancelled">Cancelled</option>
            <option value="rebooked">Rebooked</option>
          </select>
        </label>
      {/if}

      <label class="field">
        <span>Booking link (optional)</span>
        <input type="url" bind:value={link} autocomplete="off" autocapitalize="off" />
      </label>

      <label class="field">
        <span>Note (optional)</span>
        <textarea rows="3" bind:value={note}></textarea>
      </label>

      <section class="codes">
        <h2>Vouchers</h2>
        {#if rows.length > 0}
          <ul>
            {#each rows as r, i (r.id)}
              <li>
                <img src={r.url} alt={`Voucher ${i + 1}`} />
                <div class="code-side">
                  <input type="text" bind:value={r.label} placeholder="Label (optional)" aria-label={`Label for voucher ${i + 1}`} />
                  <div class="chips" role="group" aria-label={`Quick labels for voucher ${i + 1}`}>
                    {#each quickLabels as q (q)}
                      <button type="button" class="chip" aria-pressed={r.label.trim() === q} onclick={() => (r.label = q)}>{q}</button>
                    {/each}
                  </div>
                  <input type="url" inputmode="url" bind:value={r.link} placeholder="Voucher link (optional)" aria-label={`Link for voucher ${i + 1}`} autocomplete="off" autocapitalize="off" />
                  <div class="code-actions">
                    <button type="button" aria-label={`Move voucher ${i + 1} up`} disabled={i === 0} onclick={() => swap(i, i - 1)}>Up</button>
                    <button type="button" aria-label={`Move voucher ${i + 1} down`} disabled={i === rows.length - 1} onclick={() => swap(i, i + 1)}>Down</button>
                    <button type="button" class="remove" aria-label={`Remove voucher ${i + 1}`} onclick={() => removeRow(i)}>Remove</button>
                  </div>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
        <button type="button" class="secondary" onclick={() => fileInput?.click()}>Add voucher</button>
        <input bind:this={fileInput} type="file" accept="image/*" hidden onchange={picked} />
        {#if codeError}<p class="error" role="alert">{codeError}</p>{/if}
      </section>

      {#if errors.length > 0}
        <ul class="errors" role="alert">
          {#each errors as m (m)}<li>{m}</li>{/each}
        </ul>
      {/if}

      <button type="submit" class="primary" disabled={saving}>Save</button>
      {#if editing}
        <button type="button" class="danger" onclick={remove}>Delete booking</button>
      {/if}
    </form>
  {/if}
</div>

{#if pending}
  <Cropper bitmap={pending} onCrop={cropped} onCancel={closePending} />
{/if}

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
  }
  .muted {
    color: var(--color-ink-muted);
  }
  form {
    display: grid;
    gap: var(--space-4);
  }
  .field {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
    min-width: 0;
  }
  .field > span {
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-ink-muted);
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  input[type='text'],
  input[type='date'],
  input[type='time'],
  input[type='url'],
  textarea {
    width: 100%;
    min-height: var(--tap-min);
    padding: var(--space-2) var(--space-3);
    background: var(--color-surface);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-md);
    appearance: none;
    -webkit-appearance: none;
  }
  textarea {
    resize: vertical;
  }
  /* Native chevron kept; same box as the other fields. */
  select {
    width: 100%;
    min-width: 0;
    min-height: var(--tap-min);
    padding: var(--space-2) var(--space-3);
    background: var(--color-surface);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-md);
  }
  input[type='date'] {
    width: 100%;
    min-width: 0;
  }

  /* ---- Provider picker ----------------------------------------------- */
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .picker > legend,
  .sub > legend {
    padding: 0;
    margin-bottom: var(--space-1);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-ink-muted);
  }
  .group-label {
    margin: var(--space-3) 0 var(--space-2);
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    color: var(--color-ink-muted);
  }
  .options {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6rem, 1fr));
    gap: var(--space-2);
  }
  /* Selected = accent border, tinted ground AND a check badge: never colour alone. */
  .option {
    position: relative;
    min-height: var(--tap-min);
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    padding: var(--space-3) var(--space-1) var(--space-2);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    cursor: pointer;
    transition:
      background-color var(--duration) var(--ease-out),
      border-color var(--duration) var(--ease-out),
      transform var(--duration) var(--ease-out);
  }
  .option:active {
    transform: scale(0.97);
  }
  .option-name {
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
    line-height: var(--leading-tight);
    text-align: center;
    overflow-wrap: anywhere;
  }
  .tick {
    position: absolute;
    top: var(--space-1);
    right: var(--space-1);
    display: none;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: var(--radius-pill);
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
  .tick :global(svg) {
    width: 14px;
    height: 14px;
    stroke-width: 3;
  }
  .option:has(input:checked) {
    border-color: var(--color-accent);
    background: var(--color-accent-soft);
    box-shadow: inset 0 0 0 1px var(--color-accent);
  }
  .option:has(input:checked) .tick {
    display: grid;
  }
  .option:has(input:focus-visible),
  .icon-option:has(input:focus-visible),
  .swatch:has(input:focus-visible) {
    box-shadow: var(--focus-ring);
  }

  .custom {
    display: grid;
    gap: var(--space-4);
    margin-top: var(--space-4);
    padding: var(--space-4);
    background: var(--color-surface);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-raised);
  }
  .icons {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--tap-min), 1fr));
    gap: var(--space-1);
  }
  /* Selected icon fills with the chosen colour: a shape change, not just a tint. */
  .icon-option {
    min-height: var(--tap-min);
    display: grid;
    place-items: center;
    border-radius: var(--tile-radius);
    color: var(--color-ink-muted);
    cursor: pointer;
    transition:
      background-color var(--duration) var(--ease-out),
      color var(--duration) var(--ease-out);
  }
  .icon-option :global(svg) {
    width: 22px;
    height: 22px;
  }
  .icon-option:active {
    background: var(--color-pressed);
  }
  .icon-option:has(input:checked) {
    background: var(--tile-bg-selected, var(--color-accent));
    color: var(--tile-fg-selected, var(--color-on-accent));
  }
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .swatch {
    width: var(--tap-min);
    height: var(--tap-min);
    display: grid;
    place-items: center;
    border-radius: var(--radius-pill);
    background: var(--swatch);
    color: var(--swatch-fg);
    box-shadow: var(--tile-edge);
    cursor: pointer;
  }
  .swatch :global(svg) {
    width: 20px;
    height: 20px;
    stroke-width: 3;
    opacity: 0;
    transition: opacity var(--duration) var(--ease-out);
  }
  .swatch:has(input:checked) {
    outline: 2px solid var(--color-ink);
    outline-offset: 2px;
  }
  .swatch:has(input:checked) :global(svg) {
    opacity: 1;
  }
  .codes {
    display: grid;
    gap: var(--space-3);
  }
  .codes ul,
  .errors {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-2);
  }
  .codes li {
    display: flex;
    gap: var(--space-3);
    padding: var(--space-3);
    background: var(--color-surface);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-raised);
  }
  .codes img {
    flex: none;
    width: var(--tap-primary);
    height: var(--tap-primary);
    object-fit: contain;
    background: var(--color-qr-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
  }
  .code-side {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: var(--space-2);
  }
  .chips {
    display: flex;
    gap: var(--space-2);
    overflow-x: auto;
    padding-bottom: var(--space-1);
  }
  .chip {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-pill);
    background: none;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }
  .chip:active {
    background: var(--color-pressed);
  }
  .chip[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: var(--color-accent-soft);
    color: var(--color-accent);
    font-weight: var(--weight-bold);
  }
  .code-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .code-actions button {
    min-width: var(--tap-min);
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-md);
    background: none;
  }
  .code-actions button:active:not(:disabled) {
    background: var(--color-pressed);
  }
  .code-actions button:disabled {
    opacity: 0.4;
  }
  .code-actions .remove {
    color: var(--color-danger);
    border-color: var(--color-danger);
  }
  .error,
  .errors {
    color: var(--color-danger);
    font-weight: var(--weight-medium);
  }
  .errors {
    padding: var(--space-3) var(--space-4);
    background: var(--color-danger-soft);
    border-radius: var(--radius-md);
  }
  .plain {
    border: 0;
    background: none;
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-accent);
    font-weight: var(--weight-medium);
  }
  .plain:active {
    background: var(--color-pressed);
  }
  .primary,
  .secondary,
  .danger {
    min-height: var(--tap-primary);
    padding: 0 var(--space-5);
    border-radius: var(--radius-md);
    font-weight: var(--weight-bold);
    text-align: center;
  }
  .primary {
    border: 0;
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
  .primary:active {
    filter: brightness(0.85);
  }
  .primary:disabled {
    opacity: 0.5;
  }
  .secondary {
    border: 1px solid var(--color-border-strong);
    background: var(--color-surface);
  }
  .secondary:active {
    background: var(--color-pressed);
  }
  .danger {
    border: 1px solid var(--color-danger);
    background: none;
    color: var(--color-danger);
  }
  .danger:active {
    background: var(--color-danger-soft);
  }
</style>
