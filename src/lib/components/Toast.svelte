<script lang="ts">
  import { fly } from 'svelte/transition';
  import { session } from '../state/session.svelte';
</script>

<div class="toast-slot" role="status">
  {#if session.toast && !session.cinematic}
    {#key session.toast.id}
      <div class="toast" in:fly={{ y: -18, duration: 260 }} out:fly={{ y: -10, duration: 180 }}>
        <strong>{session.toast.title}</strong><span>{session.toast.detail}</span>
      </div>
    {/key}
  {/if}
</div>
