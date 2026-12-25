<script lang="ts">
  import { planetDefById } from '../data/planets';
  import type { PlanetId } from '../data/types';

  const { id }: { id: PlanetId } = $props();
  const def = $derived(planetDefById(id));
</script>

<abbr class="symbol" style:color={def.accent} title={def.resource.name}>{def.resource.symbol}</abbr>
