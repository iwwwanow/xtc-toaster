<script lang="ts">
  import { Panel } from "@xyflow/svelte";
  import { t } from "../../../localization";
  import type { Session } from "../../state";

  let { session }: { session: Session } = $props();
</script>

<!-- without it a dropped socket only greys the controls out — the page looks alive but renders nothing -->
{#if session.serverUnavailable}
  <Panel position="top-center" class="alert_ai-generated alert-error_ai-generated">{t("connection.unavailable")}</Panel>
{/if}
