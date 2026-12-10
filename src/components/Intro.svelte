<script lang="ts">
  // Launch intro: picks up where the iOS launch image (public/splash) leaves off, same layout.
  // Purely decorative: pointer-events none, so taps reach the list underneath from the first frame.
  import { onMount } from 'svelte';
  import mark from '../../public/favicon.svg?raw';

  let { onDone }: { onDone: () => void } = $props();

  onMount(() => {
    const t = setTimeout(onDone, 850); // 600ms play + 250ms fade
    return () => clearTimeout(t);
  });
</script>

<div class="intro" aria-hidden="true">
  <div class="mark">{@html mark}</div>
  <div class="name">Travocket</div>
</div>

<style>
  .intro {
    position: fixed;
    inset: 0;
    z-index: 100;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4vw;
    background: var(--color-bg);
    animation: fade 250ms ease-in 600ms forwards;
  }
  .mark {
    width: 28vw;
    height: 28vw;
    animation: grow 400ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .mark :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
  /* The ticket sits behind the pack in the SVG, so sliding it up reads as it popping out. */
  .mark :global(.ticket) {
    animation: ticket 400ms cubic-bezier(0.2, 0.8, 0.2, 1) 150ms both;
  }
  .name {
    color: var(--color-ink);
    font-size: 7vw;
    font-weight: var(--weight-bold);
    letter-spacing: -0.01em;
  }
  @keyframes grow {
    from { scale: 0.9; }
  }
  @keyframes ticket {
    from { translate: 0 70px; }
  }
  @keyframes fade {
    to { opacity: 0; }
  }
</style>
