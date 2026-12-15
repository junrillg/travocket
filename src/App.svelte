<script module lang="ts">
  // App remounts whenever the window crosses 768px; the intro plays once per page load, not per mount.
  let introPlayed = false;
</script>

<script lang="ts">
  import { onMount, tick } from 'svelte';
  import BookingForm from './components/BookingForm.svelte';
  import QrViewer from './components/QrViewer.svelte';
  import BookingList from './components/BookingList.svelte';
  import Settings from './components/Settings.svelte';
  import Intro from './components/Intro.svelte';
  import UpgradeOverlay from './components/UpgradeOverlay.svelte';
  import TripDialog from './components/TripDialog.svelte';
  import DeleteTripDialog from './components/DeleteTripDialog.svelte';
  import Trips from './components/Trips.svelte';
  import { deleteBooking, deleteTrip, initStorage, listBookings, listTrips, saveBooking, saveTrip, storageMode, type Mode } from './lib/storage';
  import { pickCurrentTrip, summarizeTrips, tripBookings } from './lib/trips';
  import { newId } from './lib/booking';
  import { nowHHMM, todayISO } from './lib/dates';
  import type { Booking, BookingStatus, Trip } from './lib/types';

  type View =
    | { name: 'list' }
    | { name: 'form'; id?: string }
    | { name: 'viewer'; id: string }
    | { name: 'settings' }
    | { name: 'trips' };

  let view = $state<View>({ name: 'list' });
  let bookings = $state<Booking[]>([]);
  let trips = $state<Trip[]>([]);
  let tripId = $state<string>(); // in memory only: a hand-picked trip lasts until the next cold start
  let tripDialog = $state<{ kind: 'new' } | { kind: 'edit'; id: string }>();
  let deletingId = $state<string>(); // trip whose delete dialog is open
  let mode = $state<Mode>(); // unknown until initStorage has picked old or new
  let upgrading = $state(false);
  let loadError = $state(false);
  let started = $state(false); // initStorage has resolved: nothing interactive renders before the mode is known
  let startError = $state(false);
  // Once per page load (module flag survives remounts), never under reduced motion, gone on the first navigation.
  let intro = $state(!introPlayed && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  introPlayed = true;

  async function refresh() {
    try {
      bookings = await listBookings();
      trips = await listTrips();
      mode = storageMode();
      if (!tripId || !trips.some((t) => t.id === tripId)) tripId = pickCurrentTrip(trips, bookings, todayISO(), nowHHMM());
      loadError = false;
    } catch {
      loadError = true; // keep the last good list
    }
  }

  // New storage shows only the current trip; old storage shows everything, as before trips.
  const shown = $derived(mode === 'new' && tripId ? tripBookings(bookings, tripId) : bookings);
  const editTrip = $derived.by(() => {
    const d = tripDialog;
    return d?.kind === 'edit' ? trips.find((t) => t.id === d.id) : undefined;
  });
  const deletingTrip = $derived(trips.find((t) => t.id === deletingId));
  const deletingBookings = $derived(deletingId ? tripBookings(bookings, deletingId) : []);
  const summaries = $derived(summarizeTrips(trips, bookings, todayISO()));

  async function saveTripName(name: string) {
    let newTripId: string | undefined;
    try {
      if (editTrip) {
        await saveTrip({ ...$state.snapshot(editTrip), name });
      } else {
        const id = newId();
        await saveTrip({ id, name, createdAt: Date.now() });
        newTripId = id;
      }
      tripDialog = undefined;
    } catch {
      alert('Could not save the trip. Try again.');
    }
    await refresh();
    if (newTripId && trips.some((t) => t.id === newTripId)) {
      tripId = newTripId; // only once it is loaded: no empty header name
      if (view.name === 'trips') view = { name: 'list' }; // straight into the new trip, ready for its first booking
    }
  }

  // From the rename dialog or a swipe: an empty trip gets a plain confirm, one with bookings the sum dialog.
  async function askDelete(id: string) {
    tripDialog = undefined;
    await tick(); // close the rename dialog before a native confirm opens
    const trip = trips.find((t) => t.id === id);
    if (!trip) return;
    if (tripBookings(bookings, id).length > 0) deletingId = id;
    else if (confirm(`Delete '${trip.name}'?`)) removeTrip(id);
  }

  async function removeTrip(id: string) {
    deletingId = undefined;
    try {
      await deleteTrip(id);
      if (tripId === id) tripId = undefined; // refresh picks the current trip again from what is left
    } catch {
      alert('Could not delete the trip. Try again.');
    }
    refresh();
  }

  async function setStatus(id: string, status: BookingStatus | undefined) {
    const b = bookings.find((x) => x.id === id);
    if (!b) return;
    const { status: _old, ...rest } = $state.snapshot(b) as Booking;
    try {
      await saveBooking(status ? { ...rest, status } : rest);
    } catch (e) {
      console.error('saveBooking failed', e);
      alert('Could not update the booking. Try again.');
    }
    refresh();
  }

  function go(next: View) {
    intro = false; // never hold a fading overlay over a QR
    view = next;
    if (next.name === 'list') refresh();
  }

  // Pick old or new storage before the first read. On failure show only a retry: guessing 'old' would
  // offer an upgrade over a live travocket-v2, and saves would land where no list shows them.
  async function start() {
    startError = false;
    try {
      await initStorage();
    } catch (e) {
      console.error('initStorage failed', e);
      startError = true;
      return;
    }
    await refresh();
    started = true;
  }

  onMount(() => {
    start();
    // A home-screen app can stay open past midnight: reload when it comes back to the front.
    const onVisible = () => {
      if (started && document.visibilityState === 'visible' && view.name === 'list') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });
</script>

<!-- inert while the upgrade overlay locks the app, so nothing behind it can be focused or tapped -->
<div inert={upgrading}>
{#if startError}
  <div class="app-shell start-error" role="alert">
    <p>Could not open your bookings.</p>
    <button class="primary" onclick={start}>Try again</button>
  </div>
{:else if !started}
  <!-- storage is starting: nothing to tap yet -->
{:else if view.name === 'list'}
  <BookingList
    bookings={shown}
    {loadError}
    {mode}
    {trips}
    {tripId}
    onTrips={() => go({ name: 'trips' })}
    onNewTrip={() => (tripDialog = { kind: 'new' })}
    onRetry={refresh}
    onUpgrade={() => (upgrading = true)}
    onOpen={(id) => go({ name: 'viewer', id })}
    onAdd={() => go({ name: 'form' })}
    onEdit={(id) => go({ name: 'form', id })}
    onDelete={async (id) => {
      try {
        await deleteBooking(id);
      } catch (e) {
        console.error('deleteBooking failed', e);
        alert('Could not delete. Try again.');
      }
      refresh();
    }}
    onSetStatus={setStatus}
    onSettings={() => go({ name: 'settings' })}
  />
{:else if view.name === 'trips'}
  <Trips
    {summaries}
    currentId={tripId}
    onSelect={(id) => {
      tripId = id;
      go({ name: 'list' });
    }}
    onNew={() => (tripDialog = { kind: 'new' })}
    onEdit={(id) => (tripDialog = { kind: 'edit', id })}
    onDelete={askDelete}
    onBack={() => go({ name: 'list' })}
  />
{:else if view.name === 'form'}
  {#key view.id}
    <BookingForm
      id={view.id}
      {trips}
      {tripId}
      {mode}
      onDone={(savedTrip) => {
        if (savedTrip) tripId = savedTrip; // the list follows the booking to its trip
        go({ name: 'list' });
      }}
    />
  {/key}
{:else if view.name === 'viewer'}
  {#key view.id}
    <QrViewer id={view.id} onClose={() => go({ name: 'list' })} />
  {/key}
{:else}
  <Settings {bookings} {mode} onUpgrade={() => (upgrading = true)} onClose={() => go({ name: 'list' })} onChanged={refresh} />
{/if}

{#if intro}<Intro onDone={() => (intro = false)} />{/if}
</div>

{#if tripDialog?.kind === 'new'}
  <TripDialog onSave={saveTripName} onClose={() => (tripDialog = undefined)} />
{:else if editTrip}
  {@const id = editTrip.id}
  <TripDialog trip={editTrip} onSave={saveTripName} onDelete={() => askDelete(id)} onClose={() => (tripDialog = undefined)} />
{/if}

{#if deletingTrip}
  {@const id = deletingTrip.id}
  <DeleteTripDialog
    name={deletingTrip.name}
    bookings={deletingBookings.length}
    vouchers={deletingBookings.reduce((n, b) => n + b.codes.length, 0)}
    onDelete={() => removeTrip(id)}
    onClose={() => (deletingId = undefined)}
  />
{/if}

{#if upgrading}
  <UpgradeOverlay
    onClose={() => {
      upgrading = false;
      go({ name: 'list' }); // reloads in the new storage when the upgrade succeeded
    }}
  />
{/if}

<style>
  .start-error {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    text-align: center;
  }
</style>
