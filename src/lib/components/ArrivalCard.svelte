<script lang="ts">
  import { planetDefById } from '../data/planets';
  import type { PlanetId } from '../data/types';

  const { id }: { id: PlanetId } = $props();
  const def = $derived(planetDefById(id));
</script>

<div class="arrival" style:--accent={def.accent}>
  <h2>
    {#each def.name as letter, i (i)}<span style:animation-delay="{0.25 + i * 0.06}s">{letter}</span>{/each}
  </h2>
  <p>{def.epithet}</p>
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
      <dt>Surface</dt>
      <dd>{def.temperature}</dd>
    </div>
  </dl>
</div>
