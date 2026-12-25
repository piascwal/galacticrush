<script lang="ts">
  import Factory from '@lucide/svelte/icons/factory';
  import Atom from '@lucide/svelte/icons/atom';
  import type { BuyQuantity } from '../state/gameState.svelte';
  import { game } from '../state/gameState.svelte';
  import { session, type Panel } from '../state/session.svelte';
  import { audio } from '../systems/audio';
  import { availableResearch } from '../systems/research';
  import BuildPanel from './BuildPanel.svelte';
  import ResearchPanel from './ResearchPanel.svelte';

  let { element = $bindable() }: { element: HTMLElement | undefined } = $props();

  const QUANTITIES: readonly BuyQuantity[] = [1, 10, 'max'];
  const researchReady = $derived(availableResearch(game).some((r) => r.affordable));

  function open(panel: Panel): void {
    session.panel = panel;
    audio.select();
  }
</script>

<section class="dock" bind:this={element}>
  <div class="dock-bar">
    <div class="tabs" role="tablist">
      <button role="tab" aria-selected={session.panel === 'build'} onclick={() => open('build')}><Factory size={18} />Construire</button>
      <button role="tab" aria-selected={session.panel === 'research'} class:alert={researchReady} onclick={() => open('research')}>
        <Atom size={18} />Recherche
      </button>
    </div>
    {#if session.panel === 'build'}
      <div class="quantity" role="group" aria-label="Quantité par achat">
        {#each QUANTITIES as q (q)}
          <button aria-pressed={game.buyQuantity === q} onclick={() => (game.buyQuantity = q)}>{q === 'max' ? 'Max' : `×${q}`}</button>
        {/each}
      </div>
    {/if}
  </div>
  {#if session.panel === 'build'}<BuildPanel />{:else}<ResearchPanel />{/if}
</section>
