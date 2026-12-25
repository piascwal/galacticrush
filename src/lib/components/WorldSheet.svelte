<script lang="ts">
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { thumbnails } from '../systems/thumbnails.svelte';
  import Sheet from './Sheet.svelte';

  const def = game.activePlanetDef;
  const owned = game.activePlanetState.buildings;
  const images = $derived(thumbnails.images[def.id]);
</script>

<Sheet title={def.name} onclose={() => (session.modal = null)}>
  <p class="prose">{def.habitability}</p>
  <h3 class="sheet-section">Autonomie <b>{game.autonomyPct(def.id)} %</b></h3>
  <ul class="goals">
    {#each def.buildings as b, i (b.key)}
      {@const count = owned[b.key] ?? 0}
      {@const known = i === 0 || (owned[def.buildings[i - 1]!.key] ?? 0) > 0}
      <li class:unknown={!known}>
        {#if images?.[b.key]}<img src={images[b.key]} alt="" />{/if}
        <div>
          <strong>{known ? b.name : 'À découvrir'}</strong>
          {#if known}<p>{b.desc}</p>{/if}
          <span class="milestone"><span style:width="{Math.min(100, (count / b.goal) * 100)}%"></span></span>
        </div>
        <b>{Math.min(count, b.goal)}/{b.goal}</b>
      </li>
    {/each}
  </ul>
</Sheet>
