<script lang="ts">
  // uiu first (tokens, reset, typography, components), the editor's local styles on top — the page uses both
  import "uiu/owo.css";
  import "uiu/ai-generated.css";
  import "../styles/app.css";

  // Dev only (?menu, vite.config.ts): every test toast and preset by name, one per line. A link is the same
  // `?toast=<name>` the page opens on load — it reloads the page and imports that toast before the editor mounts

  type Toasts = { toasts: string[]; presets: string[] };

  const url: string | undefined = import.meta.env.DEBUG_TOASTS_URL;
  let lists = $state<Toasts>({ toasts: [], presets: [] });
  let failed = $state(false);

  $effect(() => {
    if (!url) return;
    let alive = true;
    void fetch(url)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((body: Toasts) => alive && (lists = body))
      .catch(() => alive && (failed = true));
    return () => {
      alive = false;
    };
  });

  const sections = $derived([
    { title: "tests", names: lists.toasts },
    { title: "presets", names: lists.presets },
  ]);
</script>

<main class="debug-menu">
  <header class="debug-menu__header">
    <h1 class="debug-menu__title">test toasts</h1>
    <a class="btn_ai-generated btn-sm_ai-generated" href="/">back to the editor</a>
  </header>
  {#if !url}
    <p class="debug-menu__note">dev only — the list comes from the vite dev server</p>
  {:else if failed}
    <p class="debug-menu__note">the list failed to load</p>
  {/if}
  {#each sections as { title, names } (title)}
    {#if names.length > 0}
      <fieldset class="frame debug-menu__section">
        <legend><h6>{title}</h6></legend>
        {#each names as name (name)}
          <a class="debug-menu__link" href={`/?toast=${encodeURIComponent(name)}`}>{name}</a>
        {/each}
      </fieldset>
    {/if}
  {/each}
</main>