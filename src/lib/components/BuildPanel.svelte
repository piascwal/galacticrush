<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import type { BuildingDef } from '../data/types';
  import { direct } from '../direct';
  import { fmt } from '../format';
  import { buildingProduction, empireMult, MILESTONES, nextMilestone } from '../state/economy';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { audio } from '../systems/audio';
  import { thumbnails } from '../systems/thumbnails.svelte';

  const def = $derived(game.activePlanetDef);
  const owned = $derived(game.activePlanetState.buildings);
  const images = $derived(thumbnails.images[def.id]);
  const visible = $derived(def.buildings.filter((_, i) => i === 0 || (owned[def.buildings[i - 1]!.key] ?? 0) > 0));

  $effect(() => thumbnails.ensure(def.id));

  function buy(building: BuildingDef): void {
    const result = game.buyBuilding(building);
    if (result.bought === 0) {
      audio.denied();
      return;
    }
    direct().onPurchase(building.key, result);
    if (result.milestone) session.notify(building.name, `${result.milestone} exemplaires : production ×2`);
  }

  const rate = (b: BuildingDef, count: number) => buildingProduction(game, b, count, def.id) * empireMult(game);

  /** Progression vers le prochain palier qui double la production. */
  function milestoneProgress(count: number): number {
    const next = nextMilestone(count);
    if (next === null) return 1;
    const previous = MILESTONES.findLast((m) => m <= count) ?? 0;
    return (count - previous) / (next - previous);
  }
</script>

<div class="cards">
  {#each visible as b (b.key)}
    {@const count = owned[b.key] ?? 0}
    {@const offer = game.purchaseOffer(b)}
    {@const next = nextMilestone(count)}
    <article class="card" class:ready={offer.affordable} class:fresh={count === 0}>
      <button
        class="card-view"
        disabled={count === 0}
        aria-label="Voir {b.name} sur la planète"
        onclick={() => direct().focusBuilding(b.key)}
      >
        {#if images?.[b.key]}<img src={images[b.key]} alt="" draggable="false" />{/if}
        <span class="card-goal" class:done={count >= b.goal}>
          {#if count >= b.goal}<Check size={13} strokeWidth={3} />{/if}{count}<small
            >/{Math.max(b.goal, count >= b.goal ? (next ?? count) : 0)}</small
          >
        </span>
      </button>
      <div class="card-text">
        <h3>{b.name}</h3>
        <p class="card-rate">
          {#if count > 0}+{fmt(rate(b, count))}/s{:else}+{fmt(rate(b, 1))}/s{/if}
        </p>
        <span class="milestone"><span style:width="{milestoneProgress(count) * 100}%"></span></span>
      </div>
      <button class="buy" aria-disabled={!offer.affordable} onclick={() => buy(b)}>
        <span style:width="{Math.min(100, (game.activePlanetState.stock / offer.cost) * 100)}%"></span>
        <b>{fmt(offer.cost)}</b>
        {#if offer.quantity > 1}<small>×{offer.quantity}</small>{/if}
      </button>
    </article>
  {/each}
</div>
