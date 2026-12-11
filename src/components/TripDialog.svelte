<script lang="ts">
  // Create (no trip) or rename (trip given). The default name is a placeholder, not a value (spec "Create / rename trip").
  import { onMount, untrack } from 'svelte';
  import { defaultTripName } from '../lib/trips';
  import type { Trip } from '../lib/types';

  let { trip, onSave, onDelete, onClose }: {
    trip?: Trip;
    onSave: (name: string) => void;
    onDelete?: () => void;
    onClose: () => void;
  } = $props();

  const initial = untrack(() => trip?.name); // the box starts from the name at open, then belongs to the owner
  const fallback = initial ?? defaultTripName(new Date());
  let name = $state(initial ?? '');
  let dialog = $state<HTMLDialogElement>();
  onMount(() => dialog?.showModal());

  function submit(e: SubmitEvent) {
    e.preventDefault();
    onSave(name.trim() || fallback); // empty create saves the default; empty rename keeps the old name
  }
</script>

<dialog bind:this={dialog} onclose={onClose} aria-labelledby="trip-dialog-title">
  <form onsubmit={submit}>
    <h2 id="trip-dialog-title">{trip ? 'Rename trip' : 'New trip'}</h2>
    <input bind:value={name} placeholder={fallback} aria-label="Trip name" autocomplete="off" enterkeyhint="done" />
    <div class="dialog-actions">
      {#if onDelete}<button type="button" class="btn-danger-text" onclick={onDelete}>Delete trip</button>{/if}
      <button type="button" class="btn-plain" onclick={onClose}>Cancel</button>
      <button class="btn-primary">{trip ? 'Save' : 'Create'}</button>
    </div>
  </form>
</dialog>
