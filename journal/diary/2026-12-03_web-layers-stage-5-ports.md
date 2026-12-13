# 2026-12-03 — веб-слои, этап 5: порт редактора

Продолжение `2026-12-03_web-layers-stage-4-graph.md` по плану `journal/backlog/2026-11-30_web-architecture.md`.
Первые заходы этапа 5 — порт, затем A → C. Порт сделан, поведение не менялось: store читает и
пишет тост через репозиторий, `bind:nodes` / `bind:edges` пока остаются. Коммит `521c044`, не запушен.

## Сделано

- `application/repositories/editor.repository.ts` — порт `EditorRepository`: `flow` (весь тост: корень,
  группы, экспорт), `write`, `export`, `writeExport`; плюс баррель директории, `application/index.ts` его
  отдаёт;
- `infrastructure/repositories/in-memory-editor.repository.svelte.ts` — `$state.raw` на root nodes / edges,
  groups и export; `flow` собирает `FlowRoot`, `write` заменяет всё разом;
- `editor.store.svelte.ts` держит `EditorRepository` в конструкторе; `rootNodes` / `rootEdges` / `groups` /
  `exportSettings` — геттеры и сеттеры над портом, уровень на экране по-прежнему через `levelIn` /
  `withLevel`; `snapshot`, `setFlow`, `setOpenGroup`, `scope` читают `repository.flow`;
- `setFlow` и `setOpenGroup` пишут репозиторий одной записью; `keepUi` остался — A → C его снимет;
- линтер: `.repository.ts` разрешён в `application/repositories`, `.repository.svelte.ts` — в
  `infrastructure/repositories`.

## Решения

- **Порт — состояние, не операции.** `EditorRepository` отдаёт весь `FlowRoot` и принимает его целиком;
  раскладка по уровням (`levelIn` / `withLevel`) осталась общим модулем `entities`, а не методом порта:
  это отображение модели, а не правило тоста.
- **Store — view model.** UI-поля (`rendered`, `renderError`, `dropNode`, `exporting`) и playhead остались
  в store; `selected` / `measured` / `dragging` пока на узлах — их снимет A → C.
- **DI — следующий заход.** Репозиторий собирается рядом со store, потому что компоненты ещё импортируют
  `session` напрямую; перенос сборки в `entrypoints/main.ts` — вместе с A → C, до `composition-root.ts`
  этапа 6.

## Подводные камни

- **`$derived`-поле с параметром конструктора** читает `this.repository` до присваивания параметра:
  svelte-check — «Property 'repository' is used before its initialization». `scope` стал геттером
  (`scopeOf(this.repository.flow, …)`), `history` инициализируется в теле конструктора.
- **Имя `in-memory-editor.repository.svelte.ts`** не проходило `xtc/file-name`: скоупа
  `.repository.svelte.ts` не было — добавлен.
- **`Edge` от xyflow в store** больше не нужен: `FlowEdge` структурно подходит и для `bind:edges`, и для
  юс-кейсов; `keepChain` принимает `readonly FlowEdge[]`.

## Проверки

`packages/web`: `bun run lint` — 0, `bun run typecheck` (svelte-check) — 0, `bun test` — 269 pass
(61 файл), `vite build` — 0. Корневой `bun run typecheck` — зелено; `bun run test` — contract 276,
lib 190, toasts 8, web 269, server 132.

В браузере не гоняли: поведение не менялось, только чтение и запись через порт.

## Остаток

- **A → C**: агрегат без `selected` / `measured` / `dragging`, односторонние пропы, `selected` картой в
  store по ключу `(уровень, nodeId)`, `measured` из `useStore().nodeLookup`, записи через юс-кейсы
  (`move-nodes`, connect / reconnect одной записью, unlink, delete).
- **`history`** поверх `HistoryRepository` + `in-memory-history.repository.ts`.
- **DI** в `entrypoints/main.ts` и юс-кейсы поверх портов (`save-editor`, `load-editor`, `upload-image`,
  `render-frame`, `download-file`, `export-toast`).
- Браузерная проверка групп, связей и меню — руками.
