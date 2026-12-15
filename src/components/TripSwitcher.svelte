<script lang="ts">
  // Header title in new storage: the current trip's name. A tap opens the Trips page.
  import ChevronDown from '@lucide/svelte/icons/chevron-down';

  let { name, onOpen }: { name: string; onOpen: () => void } = $props();
</script>

<h1>
  <button class="switcher" aria-label={`${name}. Show all trips`} onclick={onOpen}>
    <span class="label">{name}</span><ChevronDown size={22} aria-hidden="true" />
  </button>
</h1>

<style>
  h1 {
    flex: 1;
    min-width: 0;
    font-size: var(--text-xl); /* "September 2026 Trip" fits beside the gear at 390px; longer names ellipsize */
    font-weight: var(--weight-bold);
  }
  /* One line: a long name ends in an ellipsis and the chevron always stays visible. */
  .switcher {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    min-height: var(--tap-min);
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    font-weight: inherit;
    text-align: left;
  }
  .switcher:active {
    background: var(--color-pressed);
  }
  .label {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .switcher :global(svg) {
    flex: none;
    color: var(--color-accent);
  }
</style>
