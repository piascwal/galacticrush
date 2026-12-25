<script lang="ts">
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import MapIcon from '@lucide/svelte/icons/orbit';
  import Settings from '@lucide/svelte/icons/settings-2';
  import { PLANET_DEFS } from '../data/planets';
  import { direct } from '../direct';
  import { fmt } from '../format';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import ResourceSymbol from './ResourceSymbol.svelte';

  let { element = $bindable() }: { element: HTMLElement | undefined } = $props();

  const def = $derived(game.activePlanetDef);
  const autonomy = $derived(game.autonomyPct(def.id));
  const passive = $derived(game.passiveRate(def.id));
  const missionReady = $derived(PLANET_DEFS.some((d) => game.canUnlock(d)));
</script>

<header class="hud" bind:this={element}>
  <button class="world" onclick={() => (session.modal = 'world')}>
    <span class="world-name">{def.name}<ChevronRight size={18} /></span>
    <span class="autonomy" title="Autonomie">
      <span class="autonomy-track"><span style:width="{autonomy}%"></span></span>
      <span class="autonomy-value">{autonomy} %</span>
    </span>
  </button>

  <div class="stock">
    <output class="stock-value">{fmt(game.activePlanetState.stock)}</output>
    <span class="stock-rate" class:boosted={game.manualRate > 0}>
      <ResourceSymbol id={def.id} />+{fmt(passive + game.manualRate)}/s
    </span>
  </div>

  <nav class="hud-tools">
    <button class="icon-btn" class:alert={missionReady} aria-label="Carte du système" onclick={() => direct().openMap()}><MapIcon /></button
    >
    <button class="icon-btn" aria-label="Réglages" onclick={() => (session.modal = 'settings')}><Settings /></button>
  </nav>
</header>
