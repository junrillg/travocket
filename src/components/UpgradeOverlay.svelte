<script lang="ts">
  // Locks the whole app while storage upgrades (spec "Upgrade storage"): nothing can be added or edited mid-copy.
  import { onMount, tick } from 'svelte';
  import { upgradeStorage } from '../lib/upgrade';

  let { onClose }: { onClose: () => void } = $props();

  type Phase = { name: 'running' } | { name: 'done'; count: number } | { name: 'error'; message: string };
  let phase = $state<Phase>({ name: 'running' });
  let dialog = $state<HTMLElement>();
  let action = $state<HTMLButtonElement>();

  async function start() {
    phase = { name: 'running' };
    try {
      phase = { name: 'done', ...(await upgradeStorage()) };
    } catch (e) {
      phase = { name: 'error', message: e instanceof Error ? e.message : 'Upgrade failed. Nothing was changed.' };
    }
    await tick();
    (action ?? dialog)?.focus();
  }

  onMount(() => {
    dialog?.focus();
    start();
  });
</script>

<div class="overlay">
  <div
    class="dialog"
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="upgrade-title"
    aria-describedby="upgrade-body"
    tabindex="-1"
    bind:this={dialog}
  >
    {#if phase.name === 'running'}
      <span class="spinner" aria-hidden="true"></span>
      <h2 id="upgrade-title">Upgrading storage…</h2>
      <p id="upgrade-body">Keep this screen open. This can take a moment.</p>
    {:else if phase.name === 'done'}
      <h2 id="upgrade-title">Storage upgraded</h2>
      <p id="upgrade-body">
        Upgraded {phase.count} {phase.count === 1 ? 'booking' : 'bookings'}. Your old copy stays on this phone as a backup.
      </p>
      <button class="primary" bind:this={action} onclick={onClose}>Close</button>
    {:else}
      <h2 id="upgrade-title">Upgrade failed</h2>
      <p id="upgrade-body">{phase.message}</p>
      <div class="actions">
        <button class="primary" bind:this={action} onclick={start}>Try again</button>
        <button class="secondary" onclick={onClose}>Close</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 200; /* above the Intro (100) */
    display: grid;
    place-items: center;
    padding: calc(var(--space-4) + var(--safe-top)) calc(var(--space-4) + var(--safe-right)) calc(var(--space-4) + var(--safe-bottom))
      calc(var(--space-4) + var(--safe-left));
    background: var(--color-bg);
  }
  .dialog {
    width: min(100%, 24rem);
    display: grid;
    gap: var(--space-3);
    justify-items: center;
    text-align: center;
  }
  .dialog:focus {
    outline: none;
  }
  h2 {
    margin: 0;
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
  }
  p {
    margin: 0;
    color: var(--color-ink-muted);
  }
  .actions {
    display: grid;
    gap: var(--space-2);
    width: 100%;
  }
  .spinner {
    width: var(--space-6);
    height: var(--space-6);
    border: 3px solid var(--color-pressed);
    border-top-color: var(--color-accent);
    border-radius: var(--radius-pill);
    animation: spin 900ms linear infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: none;
    }
  }
  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }
  button {
    width: 100%;
    min-height: var(--tap-primary);
    padding: 0 var(--space-5);
    border: 0;
    border-radius: var(--radius-md);
    font-weight: var(--weight-bold);
    text-align: center;
  }
  .primary {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
  .primary:active {
    filter: brightness(0.85);
  }
  .secondary {
    background: none;
    border: 1px solid var(--color-border-strong);
    color: var(--color-ink);
  }
  .secondary:active {
    background: var(--color-pressed);
  }
  button:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
</style>
