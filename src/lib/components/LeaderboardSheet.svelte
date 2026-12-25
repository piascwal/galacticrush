<script lang="ts">
  import { onMount } from 'svelte';
  import type { LeaderboardEntry } from '../data/types';
  import { formatDurationTenths } from '../format';
  import { session } from '../state/session.svelte';
  import { leaderboardAvailable, loadLeaderboard } from '../systems/leaderboard';
  import Sheet from './Sheet.svelte';

  let entries: LeaderboardEntry[] | null = $state(null);

  onMount(async () => {
    entries = await loadLeaderboard();
  });
</script>

<Sheet title="Classement" onclose={() => (session.modal = null)}>
  {#if !leaderboardAvailable}
    <p class="empty">Ce navigateur bloque l'enregistrement des scores.</p>
  {:else if entries?.length === 0}
    <p class="empty">Aucun empire achevé pour l'instant.</p>
  {:else if entries}
    <ol class="ranking">
      {#each entries as entry, i (i)}
        <li><b>{i + 1}</b><span>{entry.name}</span><time>{formatDurationTenths(entry.timeMs)}</time></li>
      {/each}
    </ol>
  {/if}
</Sheet>
