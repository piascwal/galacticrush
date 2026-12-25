<script lang="ts">
  import Maximize from '@lucide/svelte/icons/maximize';
  import Trophy from '@lucide/svelte/icons/trophy';
  import Volume2 from '@lucide/svelte/icons/volume-2';
  import VolumeX from '@lucide/svelte/icons/volume-x';
  import { direct } from '../direct';
  import { formatDurationTenths } from '../format';
  import type { Quality } from '../scene/stage';
  import { game } from '../state/gameState.svelte';
  import { session } from '../state/session.svelte';
  import { audio } from '../systems/audio';
  import { COMMANDS } from '../systems/keyboard';
  import Sheet from './Sheet.svelte';

  const QUALITIES: { id: Quality | 'auto'; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'high', label: 'Haute' },
    { id: 'medium', label: 'Moyenne' },
    { id: 'low', label: 'Légère' },
  ];
  const { stage } = direct();
  let volume = $state(audio.volume);
  let quality: Quality | 'auto' = $state(stage.autoQuality ? 'auto' : stage.quality);
  const canFullscreen = document.fullscreenEnabled;

  function setQuality(id: Quality | 'auto'): void {
    quality = id;
    stage.autoQuality = id === 'auto';
    stage.setQuality(id === 'auto' ? 'high' : id);
  }

  function toggleFullscreen(): void {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => undefined);
  }
</script>

<Sheet title="Réglages" onclose={() => (session.modal = null)}>
  <label class="row">
    {#if volume === 0}<VolumeX size={20} />{:else}<Volume2 size={20} />{/if}
    <span>Son</span>
    <input type="range" min="0" max="1" step="0.05" bind:value={volume} oninput={() => audio.setVolume(volume)} />
  </label>
  <div class="row">
    <span>Qualité 3D</span>
    <div class="quantity" role="group" aria-label="Qualité 3D">
      {#each QUALITIES as q (q.id)}<button aria-pressed={quality === q.id} onclick={() => setQuality(q.id)}>{q.label}</button>{/each}
    </div>
  </div>
  <div class="row-buttons">
    {#if canFullscreen}<button class="ghost" onclick={toggleFullscreen}><Maximize size={18} />Plein écran</button>{/if}
    <button class="ghost" onclick={() => (session.modal = 'leaderboard')}><Trophy size={18} />Classement</button>
  </div>

  <h3 class="sheet-section">Commandes</h3>
  <table class="commands">
    <tbody>
      {#each COMMANDS as c (c.label)}<tr><th>{c.label}</th><td>{c.touch}</td><td><kbd>{c.keys}</kbd></td></tr>{/each}
    </tbody>
  </table>

  <h3 class="sheet-section">Partie</h3>
  <dl class="stats">
    <div>
      <dt>Temps</dt>
      <dd>{formatDurationTenths(game.playSeconds * 1000)}</dd>
    </div>
    <div>
      <dt>Taps</dt>
      <dd>{game.totalClicks}</dd>
    </div>
  </dl>
  {#if session.screen !== 'title'}
    <button
      class="ghost wide"
      onclick={() => {
        game.save();
        location.reload();
      }}>Retour à l'écran titre</button
    >
  {/if}
  <p class="credits">
    v{__APP_VERSION__} · {__APP_COMMIT__}<br />Cartes des mondes : NASA, JPL-Caltech, USGS, Space Science Institute, Lunar and Planetary
    Institute. Mars, Jupiter, Saturne : Solar System Scope (CC BY 4.0). Voie lactée : Kevinmloch, ESA/Gaia (CC BY-SA 4.0).
  </p>
</Sheet>
