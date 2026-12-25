<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import X from '@lucide/svelte/icons/x';

  interface Props {
    title: string;
    onclose: () => void;
    children: Snippet;
  }
  const { title, onclose, children }: Props = $props();
  let dialog: HTMLDialogElement;

  onMount(() => dialog.showModal());
</script>

<!-- Toucher le fond ferme la feuille ; Échap et la croix font de même au clavier. -->
<dialog
  bind:this={dialog}
  class="sheet"
  {onclose}
  onclick={(e) => {
    if (e.target === dialog) dialog.close();
  }}
>
  <div class="sheet-body">
    <header>
      <h2>{title}</h2>
      <button class="icon-btn" aria-label="Fermer" onclick={() => dialog.close()}><X /></button>
    </header>
    {@render children()}
  </div>
</dialog>
