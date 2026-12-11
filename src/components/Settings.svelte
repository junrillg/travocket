<script lang="ts">
  import { onMount } from 'svelte';
  import { deleteAll, deletePast, hasOldCopy, type Mode } from '../lib/storage';
  import { removeOldCopy } from '../lib/upgrade';
  import { OldInUseError } from '../lib/idb';
  import { DEFAULT_LABELS, loadLabels, saveLabels } from '../lib/labels';
  import { todayISO } from '../lib/dates';
  import { BEFORE_MIN, DAY_BEFORE, buildIcs, downloadIcs, loadReminders, saveReminders, upcoming } from '../lib/reminders';
  import type { Booking } from '../lib/types';
  import type { ThemeChoice } from '../theme';

  let { bookings, mode, currentTripId, onUpgrade, onClose, onChanged }: {
    bookings: Booking[];
    mode?: Mode;
    currentTripId?: string;
    onUpgrade: () => void;
    onClose: () => void;
    onChanged: () => void;
  } = $props();

  let reminders = $state(loadReminders());
  const save = () => saveReminders($state.snapshot(reminders));
  const due = $derived(upcoming(bookings, todayISO()));
  const addAll = () => downloadIcs(buildIcs(due, reminders));
  const beforeLabel = (m: number) => (m < 60 ? `${m} min` : `${m / 60} h`);

  const THEMES: { value: ThemeChoice; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  let theme = $state<ThemeChoice>(window.travocketTheme?.get() ?? 'system');
  const setTheme = (choice: ThemeChoice) => {
    theme = choice;
    window.travocketTheme?.set(choice);
  };

  let labelText = $state(loadLabels().join('\n'));
  let labelStatus = $state('');
  function saveQuickLabels() {
    saveLabels(labelText.split('\n'));
    labelText = loadLabels().join('\n'); // a blank save shows the defaults that will be used
    labelStatus = 'Labels saved';
  }
  function resetQuickLabels() {
    labelText = saveLabels(DEFAULT_LABELS).join('\n');
    labelStatus = 'Labels saved';
  }

  let used = $state<string>();
  let persisted = $state<boolean>();
  let oldCopy = $state(false);
  let notice = $state('');
  let error = $state('');
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

  async function readStorage() {
    const usage = (await navigator.storage?.estimate?.())?.usage;
    used = usage === undefined ? undefined : `${(usage / 1_000_000).toFixed(1)} MB used`;
    persisted = (await navigator.storage?.persisted?.()) ?? false;
  }

  onMount(() => {
    readStorage().catch(() => {}); // storage info is optional: hide it if the browser refuses
  });
  // Re-check whenever the mode changes (it is undefined until storage has started, and flips on upgrade).
  $effect(() => {
    if (mode === 'new') hasOldCopy().then((v) => (oldCopy = v)).catch(() => {});
  });

  async function run(action: () => Promise<string>, failure: string | ((e: unknown) => string) = 'Could not change your bookings. Try again.') {
    notice = '';
    error = '';
    try {
      notice = await action();
      onChanged();
      readStorage().catch(() => {});
    } catch (e) {
      error = typeof failure === 'string' ? failure : failure(e);
    }
  }

  function clearPast() {
    if (!confirm('Remove all past bookings from this phone?')) return;
    return run(async () => {
      const n = await deletePast(todayISO());
      return n === 0 ? 'No past bookings' : `Removed ${n} ${n === 1 ? 'booking' : 'bookings'}`;
    });
  }

  // removeOldCopy checks, recovers anything missing, then deletes, so the confirm comes first.
  function removeOld() {
    if (!confirm('Remove the old copy of your bookings? Your bookings stay in the new storage.')) return;
    return run(async () => {
      const { recovered } = await removeOldCopy(currentTripId);
      oldCopy = false;
      return `Old copy removed${recovered > 0 ? `, recovered ${recovered} ${recovered === 1 ? 'booking' : 'bookings'}` : ''}`;
    }, (e) => (e instanceof OldInUseError ? e.message : 'Could not remove the old copy. Your bookings are safe.'));
  }

  function removeAll() {
    const trips = mode === 'new' ? ' and all trips' : '';
    if (!confirm(`Delete ALL bookings${trips} from this phone? This cannot be undone.`)) return;
    return run(async () => {
      await deleteAll();
      return `All bookings${trips} deleted`;
    });
  }
</script>

<div class="app-shell">
  <header>
    <h1>Settings</h1>
    <button class="plain" onclick={onClose}>Done</button>
  </header>

  {#if notice}<p class="notice" role="status">{notice}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}

  <section>
    <h2 id="appearance">Appearance</h2>
    <div class="segmented" role="radiogroup" aria-labelledby="appearance">
      {#each THEMES as t (t.value)}
        <label class="segment">
          <input
            class="visually-hidden"
            type="radio"
            name="theme"
            value={t.value}
            checked={theme === t.value}
            onchange={() => setTheme(t.value)}
          />
          <span>{t.label}</span>
        </label>
      {/each}
    </div>
    <p class="muted">System follows your iPhone's Light or Dark setting. QR codes always show on white.</p>
  </section>

  <section>
    <h2>Reminders</h2>
    <label class="field">
      <span>Day before</span>
      <select bind:value={reminders.dayBefore} onchange={save}>
        <option value={null}>Off</option>
        {#each DAY_BEFORE as t (t)}<option value={t}>{t}</option>{/each}
      </select>
    </label>
    <label class="field">
      <span>Before start</span>
      <select bind:value={reminders.beforeMin} onchange={save}>
        <option value={null}>Off</option>
        {#each BEFORE_MIN as m (m)}<option value={m}>{beforeLabel(m)}</option>{/each}
      </select>
    </label>
    <p class="muted">Alerts on the events Travocket adds to your Calendar. Bookings without a time only get the day-before alert. Add a booking again after you edit it.</p>
    <button class="secondary" onclick={addAll} disabled={due.length === 0}>{mode === 'new' ? 'Add all upcoming bookings from all trips to Calendar' : 'Add all upcoming bookings to Calendar'}</button>
  </section>

  <section>
    <h2>Bookings</h2>
    <button class="secondary" onclick={clearPast}>{mode === 'new' ? 'Clear past bookings from all trips' : 'Clear past bookings'}</button>
    <button class="danger" onclick={removeAll}>{mode === 'new' ? 'Delete all bookings from all trips' : 'Delete all bookings'}</button>
  </section>

  <section>
    <h2 id="quick-labels">Quick labels</h2>
    <textarea rows="5" bind:value={labelText} oninput={() => (labelStatus = '')} aria-labelledby="quick-labels"></textarea>
    <p class="muted">One label per line. They appear as quick picks on each voucher.</p>
    <button class="secondary" onclick={saveQuickLabels}>Save labels</button>
    <button class="secondary" onclick={resetQuickLabels}>Reset</button>
    {#if labelStatus}<p class="notice" role="status">{labelStatus}</p>{/if}
  </section>

  <section>
    <h2>Storage</h2>
    {#if used}<p>{used}</p>{/if}
    {#if persisted}
      <p>Saved permanently on this phone</p>
    {:else if persisted === false && !standalone}
      <p>iOS may clear data if storage runs low — add Travocket to your Home Screen</p>
    {/if}
    <p class="muted">Deleting the app from your Home Screen removes all its data.</p>
    {#if mode === 'old'}
      <button class="secondary" onclick={onUpgrade}>Upgrade storage</button>
      <p class="muted">Groups your bookings into trips. Your current copy is kept until you remove it.</p>
    {:else if oldCopy}
      <button class="secondary" onclick={removeOld}>Remove old copy</button>
      <p class="muted">Frees the space the pre-upgrade copy uses. Your bookings stay in the new storage.</p>
    {/if}
  </section>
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
  section {
    display: grid;
    gap: var(--space-3);
  }
  p {
    margin: 0;
  }
  .muted {
    color: var(--color-ink-muted);
    font-size: var(--text-sm);
  }
  .notice {
    padding: var(--space-3) var(--space-4);
    background: var(--color-today-soft);
    border-radius: var(--radius-md);
    font-weight: var(--weight-medium);
  }
  .error {
    padding: var(--space-3) var(--space-4);
    background: var(--color-danger-soft);
    color: var(--color-danger);
    border-radius: var(--radius-md);
    font-weight: var(--weight-medium);
  }
  textarea {
    width: 100%;
    padding: var(--space-2) var(--space-3);
    background: var(--color-surface);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-md);
    resize: vertical;
    appearance: none;
    -webkit-appearance: none;
  }
  .field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }
  select {
    min-width: 7rem;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    background: var(--color-surface);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-md);
  }
  select:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
  button {
    border: 0;
    background: none;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .plain {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-accent);
    font-weight: var(--weight-medium);
  }
  .plain:active {
    background: var(--color-pressed);
  }
  .secondary,
  .danger {
    min-height: var(--tap-primary);
    padding: 0 var(--space-5);
    border-radius: var(--radius-md);
    font-weight: var(--weight-bold);
    text-align: center;
  }
  .secondary {
    border: 1px solid var(--color-border-strong);
    color: var(--color-ink);
  }
  .secondary:active {
    background: var(--color-pressed);
  }
  .danger {
    background: var(--color-danger);
    color: var(--color-on-danger);
  }
  .danger:active {
    filter: brightness(0.85);
  }
  button:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
  /* Appearance: a segmented control built from real radios. The selected segment is
     raised (surface + shadow + bold), so it never relies on colour alone. */
  .segmented {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-1);
    padding: var(--space-1);
    background: var(--color-pressed);
    border-radius: var(--radius-md);
  }
  .segment {
    position: relative;
    min-height: var(--tap-min);
    display: grid;
    place-items: center;
    border-radius: var(--radius-sm);
    font-weight: var(--weight-medium);
    color: var(--color-ink-muted);
    cursor: pointer;
    transition:
      background-color var(--duration) var(--ease-out),
      box-shadow var(--duration) var(--ease-out),
      color var(--duration) var(--ease-out);
  }
  .segment:has(input:checked) {
    background: var(--color-thumb);
    color: var(--color-ink);
    font-weight: var(--weight-bold);
    box-shadow: var(--shadow-raised);
  }
  .segment:has(input:focus-visible) {
    box-shadow: var(--focus-ring);
  }
</style>
