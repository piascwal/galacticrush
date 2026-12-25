<script lang="ts">
  import { fmt, formatDurationWords } from '../format';
  import type { OfflineReport } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { audio } from '../systems/audio';
  import ResourceSymbol from './ResourceSymbol.svelte';
  import Sheet from './Sheet.svelte';

  const { report }: { report: OfflineReport } = $props();
  const close = () => (session.offline = null);
</script>

<Sheet title="Vos colonies ont travaillé" onclose={close}>
  <p class="prose">{formatDurationWords(report.seconds)} de production à mi-régime.</p>
  <ul class="offline">
    {#each report.gains as gain (gain.planetId)}
      <li><ResourceSymbol id={gain.planetId} /><b>+{fmt(gain.amount)}</b></li>
    {/each}
  </ul>
  <button
    class="primary wide"
    onclick={() => {
      audio.milestone();
      close();
    }}>Récupérer</button
  >
</Sheet>
