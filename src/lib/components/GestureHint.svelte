<script lang="ts">
  import Pointer from '@lucide/svelte/icons/pointer';
  import Rotate3d from '@lucide/svelte/icons/rotate-3d';
  import { fade } from 'svelte/transition';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';

  const TURN_HINT_AFTER_TAPS = 25;
  const hint = $derived(
    !session.hasTapped && game.totalClicks === 0
      ? { icon: Pointer, text: 'Tapez pour extraire' }
      : !session.hasTurned && session.hasTapped && game.totalClicks > TURN_HINT_AFTER_TAPS && game.totalClicks < TURN_HINT_AFTER_TAPS * 6
        ? { icon: Rotate3d, text: 'Maintenez pour tourner' }
        : null,
  );
</script>

{#if hint}
  {@const Icon = hint.icon}
  <div class="hint" transition:fade={{ duration: 250 }}><Icon size={22} />{hint.text}</div>
{/if}
