<script lang="ts">
  import { onMount } from 'svelte';
  import Settings from '@lucide/svelte/icons/settings-2';
  import Trophy from '@lucide/svelte/icons/trophy';
  import { direct } from '../direct';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { audio } from '../systems/audio';
  import { newerVersionAvailable } from '../systems/version';

  const VERSION_CHECK_MS = 600_000;
  const saved = game.hasSave();
  let armed = $state(false);
  let update = $state(false);

  onMount(() => {
    const check = async () => {
      update ||= await newerVersionAvailable(__APP_VERSION__);
    };
    void check();
    const timer = setInterval(check, VERSION_CHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  });

  function resume(): void {
    audio.unlock();
    session.offline = game.load();
    direct().begin(true);
  }

  function restart(): void {
    audio.unlock();
    if (saved && !armed) {
      armed = true;
      return;
    }
    game.reset();
    direct().begin(false);
  }
</script>

<main class="title">
  <h1><span>Galactic</span><span>Harvest</span></h1>
  <div class="title-actions">
    {#if saved}
      <button class="primary" onclick={resume}>Reprendre</button>
      <button class="ghost" class:danger={armed} onclick={restart}>{armed ? 'Effacer et recommencer ?' : 'Nouvelle partie'}</button>
    {:else}
      <button class="primary" onclick={restart}>Décoller</button>
    {/if}
  </div>
  <div class="title-tools">
    <button class="icon-btn" aria-label="Classement" onclick={() => (session.modal = 'leaderboard')}><Trophy /></button>
    <button class="icon-btn" aria-label="Réglages" onclick={() => (session.modal = 'settings')}><Settings /></button>
  </div>
  {#if update}
    <button class="update" onclick={() => location.reload()}>Nouvelle version <strong>Mettre à jour</strong></button>
  {/if}
  <small class="version">v{__APP_VERSION__}</small>
</main>
