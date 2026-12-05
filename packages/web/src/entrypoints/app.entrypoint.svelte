<script lang="ts">
  import { WorkspaceLayout, type Session } from "web/presentation";

  let { session }: { session: Session } = $props();
</script>

<WorkspaceLayout {session} />
