<script lang="ts">
  import { onMount } from 'svelte';
  import ArrivalCard from './lib/components/ArrivalCard.svelte';
  import BonusBanner from './lib/components/BonusBanner.svelte';
  import Dock from './lib/components/Dock.svelte';
  import FinaleScreen from './lib/components/FinaleScreen.svelte';
  import GestureHint from './lib/components/GestureHint.svelte';
  import Hud from './lib/components/Hud.svelte';
  import LeaderboardSheet from './lib/components/LeaderboardSheet.svelte';
  import MapScreen from './lib/components/MapScreen.svelte';
  import OfflineSheet from './lib/components/OfflineSheet.svelte';
  import Reactor from './lib/components/Reactor.svelte';
  import SettingsSheet from './lib/components/SettingsSheet.svelte';
  import TitleScreen from './lib/components/TitleScreen.svelte';
  import Toast from './lib/components/Toast.svelte';
  import WorldSheet from './lib/components/WorldSheet.svelte';
  import { createDirector, direct } from './lib/direct';
  import { game } from './lib/state/gameState.svelte';
  import { session } from './lib/state/session.svelte';
  import { audio } from './lib/systems/audio';
  import { bindKeyboard } from './lib/systems/keyboard';
  import { thumbnails } from './lib/systems/thumbnails.svelte';

  const TICK_MS = 100;
  const SAVE_MS = 10_000;
  const GAUGE_ROOM_PX = 64;

  let canvas: HTMLCanvasElement;
  let gains: HTMLDivElement;
  let hudEl: HTMLElement | undefined = $state();
  let dockEl: HTMLElement | undefined = $state();
  let failed = $state(false);

  const accent = $derived(session.screen === 'title' || session.screen === 'loading' ? '#e8c48f' : game.activePlanetDef.accent);
  const playing = $derived(session.screen === 'play');

  function tick(): void {
    if (session.screen === 'title' || session.screen === 'loading') return;
    const now = performance.now();
    if (!session.cinematic && session.screen !== 'finale') game.tick(Math.min((now - lastTick) / 1000, 1));
    lastTick = now;
    if (playing && !session.cinematic && !game.victoryShown && game.allPlanetsAutonomous()) {
      game.victoryShown = true;
      game.save();
      void direct().playFinale();
    }
  }
  let lastTick = performance.now();

  function onVisibility(): void {
    const started = session.screen !== 'title' && session.screen !== 'loading';
    if (document.hidden) {
      audio.suspend();
      direct().pause();
      if (started) game.save();
      return;
    }
    if (started && session.screen !== 'finale') session.offline = game.load() ?? session.offline;
    lastTick = performance.now();
    audio.resume();
    direct().run();
  }

  function start(): (() => void) | undefined {
    try {
      createDirector(canvas, gains);
    } catch {
      failed = true;
      return;
    }
    const director = direct();
    void director.init().then(() => thumbnails.prepare(game.hasSave() ? game.activePlanetId : 'moon'));
    director.run();
    if (import.meta.env.DEV) Object.assign(window, { __dev: { director, game, session } });
    return () => director.dispose();
  }

  onMount(() => {
    const stop = start();
    const ticker = setInterval(tick, TICK_MS);
    const saver = setInterval(() => playing && game.save(), SAVE_MS);
    const unbindKeyboard = bindKeyboard();
    const mute = () => audio.suspend();
    const unmute = () => !document.hidden && audio.resume();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', mute);
    window.addEventListener('focus', unmute);
    window.addEventListener('pagehide', mute);
    return () => {
      stop?.();
      clearInterval(ticker);
      clearInterval(saver);
      unbindKeyboard();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', mute);
      window.removeEventListener('focus', unmute);
      window.removeEventListener('pagehide', mute);
    };
  });

  // La planète occupe exactement la place que l'interface lui laisse.
  $effect(() => {
    const [hud, dock] = [hudEl, dockEl];
    if (!hud || !dock) return;
    const measure = () => {
      const side = getComputedStyle(dock).getPropertyValue('--side').trim() === '1';
      const box = dock.getBoundingClientRect();
      direct().setFreeArea({
        top: hud.getBoundingClientRect().bottom,
        right: side ? window.innerWidth - box.left : 0,
        bottom: side ? GAUGE_ROOM_PX : window.innerHeight - box.top + GAUGE_ROOM_PX,
        left: 0,
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(hud);
    observer.observe(dock);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  });
</script>

<div class="app" style:--accent={accent} class:grabbing={session.grabbing} class:overcharged={playing && game.overcharged}>
  <canvas bind:this={canvas} class="scene" aria-label="Planète en 3D"></canvas>
  <div bind:this={gains} class="gains" aria-hidden="true"></div>

  {#if failed}
    <p class="unsupported">Ce navigateur ne permet pas la 3D (WebGL 2).</p>
  {:else if session.screen === 'title'}
    <TitleScreen />
  {:else if playing}
    <div class="play" class:away={session.cinematic}>
      <Hud bind:element={hudEl} />
      <Dock bind:element={dockEl} />
      <Reactor />
      <BonusBanner />
      {#if !session.cinematic}<GestureHint />{/if}
    </div>
    {#if session.cinematic}
      <button class="skip" onclick={() => direct().skipCinematic()}>Passer</button>
    {/if}
    {#if session.arrival}<ArrivalCard id={session.arrival} />{/if}
  {:else if session.screen === 'map'}
    <MapScreen />
  {:else if session.screen === 'finale'}
    <FinaleScreen />
  {/if}

  <Toast />
  {#if session.modal === 'settings'}<SettingsSheet />{/if}
  {#if session.modal === 'world'}<WorldSheet />{/if}
  {#if session.modal === 'leaderboard'}<LeaderboardSheet />{/if}
  {#if session.offline && !session.cinematic && playing}<OfflineSheet report={session.offline} />{/if}
</div>
