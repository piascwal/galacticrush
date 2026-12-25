<script lang="ts">
  import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
  import Gem from '@lucide/svelte/icons/gem';
  import Pickaxe from '@lucide/svelte/icons/pickaxe';
  import Radiation from '@lucide/svelte/icons/radiation';
  import Rocket from '@lucide/svelte/icons/rocket';
  import TrendingUp from '@lucide/svelte/icons/trending-up';
  import Wrench from '@lucide/svelte/icons/wrench';
  import type { RdDef, RdIcon } from '../data/types';
  import { fmt } from '../format';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { audio } from '../systems/audio';
  import { availableResearch } from '../systems/research';
  import ResourceSymbol from './ResourceSymbol.svelte';

  const ICONS: Record<RdIcon, typeof Gem> = {
    tap: Pickaxe,
    cost: Wrench,
    passive: TrendingUp,
    neural: BrainCircuit,
    travel: Rocket,
    vein: Gem,
    reactor: Radiation,
  };
  const offers = $derived(availableResearch(game));

  function buy(def: RdDef): void {
    if (!game.buyRD(def)) {
      audio.denied();
      return;
    }
    audio.milestone();
    session.notify(def.name, def.desc);
  }
</script>

<div class="cards research">
  {#each offers as { def, payer, affordable, progress } (def.key)}
    {@const Icon = ICONS[def.icon]}
    <article class="card" class:ready={affordable}>
      <div class="card-view glyph"><Icon size={34} strokeWidth={1.4} /></div>
      <div class="card-text">
        <h3>{def.name}</h3>
        <p class="card-effect">{def.desc}</p>
      </div>
      <button class="buy" aria-disabled={!affordable} onclick={() => buy(def)}>
        <span style:width="{progress * 100}%"></span>
        <b>{fmt(def.cost)}</b><ResourceSymbol id={payer} />
      </button>
    </article>
  {:else}
    <p class="empty">Toutes les recherches sont acquises.</p>
  {/each}
</div>
