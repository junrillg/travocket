<script module lang="ts">
  // One open row across every list on screen, like iOS Mail.
  const shared = $state<{ openId?: string }>({});
  export const closeSwipe = () => (shared.openId = undefined);
</script>

<script lang="ts">
  import type { Component, Snippet } from 'svelte';

  export interface SwipeAction {
    label: string;
    aria: string; // e.g. "Delete Night tours"
    icon: Component<{ size?: number; 'aria-hidden'?: 'true' }>;
    tone: 'accent' | 'danger' | 'done' | 'neutral';
    run: () => void;
  }

  let { id, actions, onTap, children, tint = false }: {
    id: string;
    actions: SwipeAction[];
    onTap: () => void;
    children: Snippet;
    tint?: boolean; // today-green ground
  } = $props();

  const W = 76; // px per action
  const width = $derived(actions.length * W);
  let drag = $state<number>();
  let track: { pointer: number; x: number; y: number; base: number; moving: boolean } | undefined;
  let swiped = false; // the click that ends a swipe is not a tap
  let closedOnDown = false; // nor is the tap that only closed another row

  const open = $derived(shared.openId === id);
  const offset = $derived(drag ?? (open ? -width : 0));

  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    closedOnDown = !!shared.openId && shared.openId !== id;
    if (closedOnDown) shared.openId = undefined;
    track = { pointer: e.pointerId, x: e.clientX, y: e.clientY, base: open ? -width : 0, moving: false };
  }
  function move(e: PointerEvent) {
    if (!track || e.pointerId !== track.pointer) return;
    const dx = e.clientX - track.x;
    const dy = e.clientY - track.y;
    if (!track.moving) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (track = undefined); // a scroll
      if (Math.abs(dx) < 8) return;
      track.moving = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    // Rubber-band past the actions; no swipe to the right of rest.
    let x = track.base + dx;
    if (x < -width) x = -width - (-width - x) / 4;
    drag = Math.min(0, x);
  }
  function up() {
    if (track?.moving && drag !== undefined) {
      shared.openId = drag < -width / 2 ? id : undefined;
      swiped = true;
    }
    track = undefined;
    drag = undefined;
  }
  function tap() {
    if (swiped) return void (swiped = false);
    if (closedOnDown) return void (closedOnDown = false);
    if (shared.openId) return void (shared.openId = undefined); // a tap on an open row closes it
    onTap();
  }
</script>

<li class="row" class:tint>
  <!-- Behind the card; a keyboard user tabbing into them slides the card aside. -->
  <div class="actions" onfocusin={() => (shared.openId = id)}>
    {#each actions as a (a.label)}
      {@const Icon = a.icon}
      <button class={`act ${a.tone}`} aria-label={a.aria} onclick={() => { shared.openId = undefined; a.run(); }}>
        <Icon size={20} aria-hidden="true" /><span>{a.label}</span>
      </button>
    {/each}
  </div>
  <button
    class="card"
    class:dragging={drag !== undefined}
    style:transform={`translateX(${offset}px)`}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onclick={tap}
  >
    {@render children()}
  </button>
</li>

<style>
  .row {
    position: relative;
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-raised);
    overflow: hidden; /* clips the card as it slides and the actions behind it */
  }
  .actions {
    position: absolute;
    inset: 0 0 0 auto;
    display: flex;
  }
  .act {
    width: 76px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    border: 0;
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    text-align: center;
  }
  .act.accent {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
  .act.danger {
    background: var(--color-danger);
    color: var(--color-on-danger);
  }
  .act.done {
    background: var(--color-today);
    color: var(--color-on-today);
  }
  .act.neutral {
    background: var(--color-ink-muted);
    color: var(--color-surface);
  }
  .act:active {
    filter: brightness(0.85);
  }
  .act:focus-visible {
    outline-offset: -3px;
    box-shadow: inset 0 0 0 3px var(--color-surface);
  }
  .card {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
    border: 0;
    background: var(--color-surface);
    text-align: left;
    touch-action: pan-y; /* the page still scrolls; sideways moves come to us */
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    transition: transform calc(var(--duration) * 1.5) var(--ease-out), background-color var(--duration) var(--ease-out);
  }
  .card.dragging {
    transition: none;
  }
  .card:active {
    background: var(--color-pressed);
  }
  .tint .card {
    background: var(--color-today-soft);
  }
  .card:focus-visible {
    outline-offset: -3px;
    box-shadow: inset var(--focus-ring);
  }
</style>
