<script lang="ts">
  import Sun from '@lucide/svelte/icons/sun';
  import Radiation from '@lucide/svelte/icons/radiation';
  import { BONUS_DURATION_MS } from '../data/bonuses';
  import { game } from '../state/gameState.svelte';

  const bonus = $derived(game.activeBonus);
</script>

{#if bonus}
  <div class="bonus">
    {#if bonus.def.key === 'solarStorm'}<Sun size={20} />{:else}<Radiation size={20} />{/if}
    <span>{bonus.def.desc}</span>
    {#key bonus.endsAt}<i style:animation-duration="{BONUS_DURATION_MS}ms"></i>{/key}
  </div>
{/if}
