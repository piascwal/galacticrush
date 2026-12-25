<script lang="ts">
  import Lock from '@lucide/svelte/icons/lock';
  import X from '@lucide/svelte/icons/x';
  import { fade } from 'svelte/transition';
  import { PLANET_DEFS, planetDefById } from '../data/planets';
  import { direct } from '../direct';
  import { fmt } from '../format';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { audio } from '../systems/audio';
  import ResourceSymbol from './ResourceSymbol.svelte';

  const def = $derived(planetDefById(session.mapSelection));
  const planet = $derived(game.planets[def.id]);
  const source = $derived(def.unlockFrom ? planetDefById(def.unlockFrom) : null);
  const reachable = $derived(!!source && game.planets[source.id].unlocked);
  const cost = $derived(game.unlockCost(def));

  function launch(): void {
    if (!game.unlockPlanet(def)) {
      audio.denied();
      return;
    }
    direct().travelTo(def.id, 'launch');
  }
</script>

<div class="map" in:fade={{ duration: 350 }}>
  <button class="icon-btn map-close" aria-label="Fermer la carte" onclick={() => (session.screen = 'play')}><X /></button>
  {#each session.mapLabels as label (label.id)}
    {@const target = planetDefById(label.id)}
    {@const open = game.planets[label.id].unlocked}
    <button
      class="map-label"
      class:selected={label.id === def.id}
      class:locked={!open}
      style:transform="translate({label.x}px, {label.y + label.radius + 8}px) translateX(-50%)"
      onclick={() => (session.mapSelection = label.id)}
    >
      {#if !open}<Lock size={13} />{/if}{target.name}
      {#if open}<small>{game.autonomyPct(label.id)} %</small>{/if}
    </button>
  {/each}

  {#key def.id}
    <section class="mission" style:--accent={def.accent} in:fade={{ duration: 200 }}>
      <div class="mission-head">
        <h2>{def.name}</h2>
        <p>{def.epithet}</p>
      </div>
      {#if planet.unlocked}
        <dl>
          <div>
            <dt>Stock</dt>
            <dd>{fmt(planet.stock)} <ResourceSymbol id={def.id} /></dd>
          </div>
          <div>
            <dt>Production</dt>
            <dd>{fmt(game.passiveRate(def.id))}/s</dd>
          </div>
          <div>
            <dt>Autonomie</dt>
            <dd>{game.autonomyPct(def.id)} %</dd>
          </div>
        </dl>
        <button class="primary" onclick={() => direct().travelTo(def.id, 'hop')}
          >{def.id === game.activePlanetId ? 'Revenir' : 'Voyager'}</button
        >
      {:else}
        <dl>
          <div>
            <dt>Distance</dt>
            <dd>{def.distance}</dd>
          </div>
          <div>
            <dt>Gravité</dt>
            <dd>{def.gravity}</dd>
          </div>
          <div>
            <dt>Ressource</dt>
            <dd>{def.resource.name}</dd>
          </div>
        </dl>
        {#if source && reachable}
          <button class="primary mission-launch" aria-disabled={!game.canUnlock(def)} onclick={launch}>
            <span style:width="{Math.min(100, (game.planets[source.id].stock / cost) * 100)}%"></span>
            <b>Décoller</b><em>{fmt(game.planets[source.id].stock)} / {fmt(cost)} <ResourceSymbol id={source.id} /></em>
          </button>
        {:else if source}
          <p class="mission-blocked"><Lock size={16} />Escale nécessaire : {source.name}</p>
        {/if}
      {/if}
    </section>
  {/key}
  <span class="sr-only">{PLANET_DEFS.length} mondes</span>
</div>
