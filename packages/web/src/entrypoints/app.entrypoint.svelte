<script lang="ts">
  import { DebugMenuLayout, WorkspaceLayout, type Session } from "web/presentation";
  import { isDebugMenu } from "./debug.entrypoint";

  let { session }: { session: Session } = $props();
  // `?menu` (dev only): the whole page is the list of test toasts — the editor isn't mounted
  const debugMenu = isDebugMenu();
</script>

{#if debugMenu}
  <DebugMenuLayout />
{:else}
  <WorkspaceLayout {session} />
{/if}
