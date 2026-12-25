<script lang="ts">
  import { game } from '../state/gameState.svelte';
  import { REACTOR_TIERS } from '../state/reactor';

  const SEGMENTS = 28;
  const lit = $derived(game.activeBonus?.def.forceOvercharge ? SEGMENTS : Math.round(game.reactor.charge * SEGMENTS));
  const mult = $derived(String(game.tapMult).replace('.', ','));
</script>

<div
  class="reactor"
  class:hot={game.overcharged}
  role="meter"
  aria-label="Charge du réacteur"
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={Math.round(game.reactor.charge * 100)}
>
  <div class="reactor-bar">
    {#each { length: SEGMENTS }, i (i)}
      <i
        class:lit={i < lit}
        class:tier={REACTOR_TIERS.some((t) => t.from > 0 && Math.round(t.from * SEGMENTS) === i)}
        style:--i={i / SEGMENTS}
      ></i>
    {/each}
  </div>
  {#key mult}<strong>×{mult}</strong>{/key}
</div>
