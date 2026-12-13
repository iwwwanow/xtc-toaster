<script lang="ts">
  import { Panel } from "@xyflow/svelte";
  import { untrack } from "svelte";
  import { NODE_CATEGORIES, NODE_HINTS, NODE_LABELS, groupItem, useNodeMenuPanel } from "../../hooks";
  import { t } from "../../../localization";
  import type { Session } from "../../state";

  let { session }: { session: Session } = $props();

  // the menu's behaviour (the drag, the hint) is the hook's; the items themselves are node-menu.hook's
  const menu = useNodeMenuPanel(untrack(() => session));
</script>

<Panel position="top-left">
  <div class="node-menu-panel">
    {#if menu.menuHref}
      <a class="btn_ai-generated node-menu__menu" href={menu.menuHref} title={t("menu.linkTitle")}
        >{t("menu.menu")}</a
      >
    {/if}
    <fieldset class="frame node-menu" onscroll={menu.onscroll}>
    <legend><h6>{t("menu.nodes")}</h6></legend>
    {#each NODE_CATEGORIES as { name, types } (name)}
      <!-- a labeled rule (uiu) over each group, the first included -->
      <fieldset class="hr_fieldset"><legend><h6>{name}</h6></legend></fieldset>
      {#each types as type (type)}
        <!-- dragged onto the canvas, not clicked — a button only by its look (uiu), hover included -->
        {@const taken = menu.taken(type)}
        <div
          class="btn_ai-generated btn-sm_ai-generated"
          draggable={!taken}
          role="listitem"
          style="justify-content: flex-start"
          style:cursor={taken ? "not-allowed" : "grab"}
          style:opacity={taken ? 0.4 : 1}
          ondragstart={(event) => menu.ondragstart(event, type)}
          ondragend={menu.ondragend}
          onmouseenter={(event) => menu.onenter(NODE_HINTS[type], event)}
          onmouseleave={menu.onleave}
        >
          {NODE_LABELS[type]}
        </div>
      {/each}
    {/each}
    {#if session.groups.length > 0}
      <!-- the groups of this toast: each dragged out is another instance, linked to the rest; inside a group — nested
           there, except the group itself and the ones holding it (19.11). One no instance uses can be deleted -->
      <fieldset class="hr_fieldset"><legend><h6>{t("menu.groups")}</h6></legend></fieldset>
      {#each session.groups as { id, name } (id)}
        {@const nested = !session.canNest(id)}
        {@const unused = session.instancesOf(id) === 0}
        <div class="node-menu__group">
          <div
            class="btn_ai-generated btn-sm_ai-generated"
            draggable={!nested}
            role="listitem"
            style="justify-content: flex-start; flex: 1; min-width: 0"
            style:cursor={nested ? "not-allowed" : "grab"}
            style:opacity={nested ? 0.4 : 1}
            ondragstart={(event) => menu.ondragstart(event, groupItem(id))}
            ondragend={menu.ondragend}
            onmouseenter={(event) =>
              menu.onenter(nested ? t("menu.nestedHint") : t("menu.instanceHint"), event)}
            onmouseleave={menu.onleave}
          >
            {name}
          </div>
          {#if unused}
            <button
              class="btn_ai-generated btn-sm_ai-generated"
              aria-label={t("menu.deleteGroupAria", { name })}
              title={t("menu.deleteGroupTitle")}
              onclick={() => session.removeGroup(id)}>×</button
            >
          {/if}
        </div>
      {/each}
    {/if}
    </fieldset>
  </div>
</Panel>

{#if menu.hint}
  {#key menu.hint.text}
    <span class="tooltip__content_ai-generated fixed-hint" style="left: {menu.hint.x}px; top: {menu.hint.y}px">{menu.hint.text}</span>
  {/key}
{/if}
