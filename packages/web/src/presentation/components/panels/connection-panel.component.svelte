<script lang="ts">
  import { Panel } from "@xyflow/svelte";
  import type { Session } from "../../state";

  let { session }: { session: Session } = $props();
</script>

<!-- without it a dropped socket only greys the controls out — the page looks alive but renders nothing -->
{#if session.serverUnavailable}
  <Panel position="top-center" class="alert_ai-generated alert-error_ai-generated">server unavailable — reconnecting…</Panel>
{/if}
