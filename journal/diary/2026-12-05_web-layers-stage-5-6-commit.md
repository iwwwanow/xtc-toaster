# 2026-12-05 — веб-слои, этапы 5–6: закоммичены

Работа двух этапов закоммичена одним коммитом `68a67b9` (`refactor(web): stages 5-6 — server/file ports,
composition root, session by prop`), подпись `id_ed25519`, ветка `refactor/architecture`. Что именно сделано
и почему — в `2026-12-05_web-layers-stage-5-ports.md` и `2026-12-05_web-layers-stage-6-presentation.md`; здесь —
состояние после коммита и следующий шаг.

## Состояние

- рабочее дерево чистое, не запушено (публикацией занимается git-sync); в коммит вошло всё, что висело с 04.12:
  persist, DI, порты сервера и файлов (этап 5) и composition root / пропсы / контекст (этап 6), вместе с
  документацией — план, `AGENTS.md`, `planning.md`, четыре дневника;
- одним коммитом, а не двумя: файлы этапов перемешаны (`editor.store.svelte.ts`, `entrypoints/main.ts`,
  `workspace.layout.svelte`, план), чистое разделение потребовало бы ручного разбиения хунков и временного
  отката этапа 6 — не стоило риска;
- проверки перед коммитом (файлы после них не менялись): web — lint 0, svelte-check 0 ошибок / 0 предупреждений,
  `bun test` 321 pass (77 файлов), `vite build` 0; корень — `typecheck` зелёный, contract / lib / toasts / web 321 /
  server 132; headless chromium — upload по `DEBUG_IMAGE`, рендер в output, `download png`, `export toast`, отказ
  `.txt`, gif 24 / 24 кадра; persist через перезагрузку, `?toast=all-nodes` (9 узлов), `?toast=broken-cycle`
  («the graph loops»), `?toast=animation` — активный `render gif`.

## Что стоит помнить

- `composition-root.ts` (`composeSession()`) — единственное место, где выбираются адаптеры портов и строится
  `Session`; `entrypoints/main.ts` — mount + `connect()` + `applyDebug()`, debug — `entrypoints/debug.entrypoint.ts`.
- Глобального `session` нет: пропсы `app.entrypoint.svelte` → `WorkspaceLayout` → `Editor`, панели — пропсами,
  поддерево xyflow (`nodeTypes`, `edgeTypes`, `Slider`) — `presentation/state/editor.context.ts`.
- Подпись коммитов идёт SSH-ключом `~/.ssh/id_ed25519`; если ssh-agent пуст после перезагрузки, `git commit`
  падает на `ssh_askpass` — лечится `ssh-add ~/.ssh/id_ed25519`.
- Стрелки клавиатуры по-прежнему двигают только копию пропа xyflow — `TODO(владелец)` в `editor.component.svelte`.

## Остаток

- Этап 7 (мелочи): `import-x/no-extraneous-dependencies` по `package.json` слоёв; community-плагины
  (`eslint-plugin-check-file`, boundaries entry points / `import-x/no-internal-modules`) вместо локальных
  `xtc/file-name` / `xtc/import-boundaries`; prettier для svelte в conform; убрать `<leader>in`; lint в CI.
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
