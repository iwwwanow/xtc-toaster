<script lang="ts">
  import { DebugMenuLayout, WorkspaceLayout } from "web/infrastructure";
  import type { Session } from "web/infrastructure";
  import type { AppConfig } from "../config";
  import { isDebugMenu } from "./debug.entrypoint";

  let { session, config }: { session: Session; config: AppConfig } = $props();
  // `?menu` (dev only): the whole page is the list of test toasts — the editor isn't mounted
  const debugMenu = $derived(isDebugMenu(config));
</script>

{#if debugMenu}
  <DebugMenuLayout url={config.debugToastsUrl} />
{:else}
  <WorkspaceLayout {session} />
{/if}
