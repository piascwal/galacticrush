<script lang="ts">
  import { onMount } from 'svelte';
  import type { LeaderboardEntry } from '../data/types';
  import { formatDurationTenths } from '../format';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { leaderboardAvailable, loadLeaderboard, MAX_ENTRIES, qualifies, saveLeaderboardList } from '../systems/leaderboard';

  const timeMs = game.playSeconds * 1000;
  let list: LeaderboardEntry[] | null = $state(null);
  let name = $state('');
  let rank: number | null = $state(null);
  const ranked = $derived(qualifies(list, timeMs));

  onMount(async () => {
    if (leaderboardAvailable) list = await loadLeaderboard();
  });

  async function record(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (!list) return;
    const entry: LeaderboardEntry = { name: name.trim().slice(0, 18) || 'Anonyme', timeMs, clicks: game.totalClicks };
    const next = [...list, entry].sort((a, b) => a.timeMs - b.timeMs).slice(0, MAX_ENTRIES);
    if (await saveLeaderboardList(next)) rank = next.indexOf(entry) + 1;
  }
</script>

<div class="finale">
  <div class="finale-title">
    <h2>Le système est à vous</h2>
    <p>Cinq mondes autonomes</p>
  </div>
  <section class="finale-card">
    <dl class="stats">
      <div>
        <dt>Temps</dt>
        <dd>{formatDurationTenths(timeMs)}</dd>
      </div>
      <div>
        <dt>Taps</dt>
        <dd>{game.totalClicks}</dd>
      </div>
    </dl>
    {#if rank}
      <p class="finale-rank">Rang {rank}</p>
    {:else if ranked}
      <form onsubmit={record}>
        <input type="text" maxlength="18" placeholder="Votre nom" aria-label="Votre nom" bind:value={name} />
        <button class="ghost">Enregistrer</button>
      </form>
    {/if}
    <button class="primary wide" onclick={() => (session.screen = 'play')}>Continuer l'empire</button>
  </section>
</div>
