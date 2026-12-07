<script lang="ts">
  import { Panel } from "@xyflow/svelte";
  import type { Session } from "../../state";

  let { session }: { session: Session } = $props();

  // the release tag, read once in src/config.ts (vite.config.ts) — dev / a local build is "dev"
  const version = $derived(session.appVersion);
</script>

<!-- the bottom-right corner is Controls' (over xyflow's attribution) -->
<Panel position="bottom-left" class="field__hint_ai-generated">
  {version === "dev" ? "dev" : `v${version}`}
</Panel>
