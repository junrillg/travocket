<script lang="ts">
  // Delete a trip that has bookings: plain consequence plus a sum to type (spec "Delete trip").
  import { onMount } from 'svelte';
  import { deleteTripMessage, mathQuestion } from '../lib/trips';

  let { name, bookings, vouchers, onDelete, onClose }: {
    name: string;
    bookings: number;
    vouchers: number;
    onDelete: () => void;
    onClose: () => void;
  } = $props();

  const q = mathQuestion(); // a fresh sum each time the dialog opens (it is remounted per open)
  let answer = $state('');
  const ok = $derived(Number(answer) === q.answer);
  let dialog = $state<HTMLDialogElement>();
  onMount(() => dialog?.showModal());
</script>

<dialog bind:this={dialog} onclose={onClose} role="alertdialog" aria-labelledby="delete-trip-title" aria-describedby="delete-trip-body">
  <form
    onsubmit={(e) => {
      e.preventDefault();
      if (ok) onDelete();
    }}
  >
    <h2 id="delete-trip-title">Delete trip?</h2>
    <p id="delete-trip-body">{deleteTripMessage(name, bookings, vouchers)}</p>
    <label class="sum">
      <span>To confirm, what is {q.a} + {q.b}?</span>
      <input bind:value={answer} inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done" />
    </label>
    <div class="dialog-actions">
      <button type="button" class="btn-plain" onclick={onClose}>Cancel</button>
      <button class="btn-danger" disabled={!ok}>Delete</button>
    </div>
  </form>
</dialog>

<style>
  .sum {
    display: grid;
    gap: var(--space-2);
    font-weight: var(--weight-medium);
  }
</style>
