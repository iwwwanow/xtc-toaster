# 2026-11-30 — раскладка packages/web по слоям

Работа по плану `journal/backlog/2026-11-30_web-architecture.md` на ветке `refactor/architecture`
(origin был `62fdbf5`, этапы 0–1). Продолжение 01.12 — `journal/diary/2026-12-01_web-layers-refactor.md`:
этап 2, линтер и направление. Сделаны этапы 0–2; ветка из красной (236 ошибок `svelte-check`,
10 падающих тестов после bulk-rename) стала зелёной.

## Этап 0: именованные id в контракте

`6e08a48`. В `packages/contract/src/graph.ts` появились схемы `LayerRowIdSchema`,
`AnimationTrackIdSchema`, `DelayRowIdSchema`, `GraphEdgeIdSchema`, `GroupIdSchema` (`z.string().min(1)`)
и типы от сущностей — `LayerRowId = LayerRow["id"]`, `AnimationTrackId = AnimationTrack["id"]`, и т. д.
Бренда нет сознательно: id трека — это id хендла xyflow, `targetHandle` — обычная строка. На схемы
переведены поля, где эти id уже были (`LayerRow.id`, `AnimationTrack.id`, `DelayRow.id`,
`GroupNode.data.group`, `GraphEdge.id`, `GroupDefinition.id`), в `validate.ts` — `GraphIssue.group`
и множества/карты id определений, в `groups.ts` — карты `definitions`/`exposed`. Шесть новых тестов
пинают `min(1)` у каждой сущности с точным путём ошибки: контракт 276 pass, сервер и `lib` зелёные.

## Этап 1: раскладка, имена, баррели, импорты

`62fdbf5`, 80 файлов. Логику не трогали — только перемещения, имена и импорты.

- `application/` — `use-cases/` (плоско `layers`, `delay`, `history`, `graph`, `groups`, `slider`
  уехал в presentation) плюс `use-cases/animation/` (7 модулей и два WIP-класса юс-кейсов),
  баррели `application/`, `use-cases/`, `animation/`.
- `infrastructure/repositories/` — `local-storage-persist`, `ws-render-socket`, `http-image-upload`,
  `browser-file-download` (`.repository.ts`, тесты рядом) и баррели слоя и директории.
- `presentation/` — `state/editor.store.svelte.ts` (это бывший `session.svelte.ts`, `session` пока
  глобальный), `layouts/workspace.layout.svelte`, `styles/app.css`, `hooks/{arrange.hook,
  row-drag.hook.svelte}`, `components/`: `editor.component.svelte`, `nodes/*-node.component.svelte`
  ×26, `panels/*-panel.component.svelte` ×7 (`drag-zones-panel`, `node-menu-panel`,
  `selection-toolbar-panel`), `controls/slider.component.svelte` + `slider.util.ts`,
  `edges/wire.component.svelte`. Баррель на каждую директорию.
- `entrypoints/`: `main.ts` — mount + connect + debug (бывший `composition-root.ts`), корневой
  компонент `app.entrypoint.svelte` рендерит `<WorkspaceLayout />`. `index.html` смотрит на
  `entrypoints/main.ts`. `composition-root.ts` удалён до этапа 5: DI соберётся в `main.ts`.

### Как чинили импорты

Bulk-rename испортил относительные пути регулярно: `./application/use-cases/graphraph`,
`historytory`, `layersyers`, `sliderider`, `socketcket`, `uploadload`, `../../arrangetion/…`,
`../../graphcation/…`. Половина файлов уже лежала в новых каталогах, поэтому путь резолвился и из
текущего места, и из до-WIP (master) положения. Один проход скриптом по `src`: для каждого
спецификатора пробовались каталог файла, корень `src`, `nodes/`, `panels/`, `application/use-cases/`;
цель находилась в таблице перемещений (WIP + этого этапа), затем считался новый относительный путь.
Импорты из presentation в `application`/`infrastructure` сведены к баррелям слоя — кроме `session`,
для неё прямой путь `presentation/state/editor.store.svelte.ts` (баррель `presentation` замкнул бы цикл).

### Подводные камни

- `nodes/index.ts` и `panels/index.ts` после bulk-rename оказались пустыми — `nodeTypes` был потерян,
  `panels/` давал «is not a module». `nodeTypes` восстановлен по master с новыми именами, панели
  реэкспортируются явно.
- `export *` не отдаёт default: компоненты в баррелях только явно (`export { default as X }`).
- `TOASTS_DIR` в `test-toasts.test.ts` после переноса ушёл в `packages/web/tests/toasts`; исправлен на
  `../../../../../tests/toasts` (корневой `tests/toasts`).
- Каталоги в резолвере путей: `existsSync` на директории давал ложные попадания — проверять `isFile()`.
- Один прогон корневого `bun run test` завершился кодом 1 при всех зелёных фильтрах; повторный — 0.
  Не воспроизвёл, подозрение на флейк bun при параллельных прогонах.

## Этап 2 (01.12): линтер

`475166e`. `packages/web/eslint.config.js` — flat config: eslint 10.16.0, eslint-plugin-svelte 3.24.1
(парсер и базовые правила, `recommended` не включали — UI всё равно перерисуют руками),
typescript-eslint 8.74.0 (парсер TS). Свои правила — `packages/web/eslint/rules/`, проектные, не пакет:

- `file-name`: каждый сегмент кебаб-кейс; скоуп обязателен и сверяется с деревом (`.use-case.ts` — только
  `application/use-cases/`, `.repository.ts` — `infrastructure/repositories/`, `.component.svelte` —
  `presentation/components/`, …); `nodes/*` — `*-node.component.svelte`, `panels/*` —
  `*-panel.component.svelte`; `index.ts`, `entrypoints/main.ts`, `composition-root.ts` — особые имена.
- `import-boundaries`: между слоями — только баррель слоя; внутри `presentation`/`infrastructure` —
  `index.ts` директории; в `application` — только контракт, xyflow пока `import type` до этапа 4–5;
  внутри `application` прямые импорты разрешены — юс-кейсы компонуются, баррель дал бы цикл.

Почему не `no-internal-modules`: правилу нужны скоуп по дереву и type-only дверь для xyflow, у плагина
этого нет; резолвить абсолютные пути для `no-internal-modules` тоже пришлось бы отдельным резолвером.
Временно открыто, с `TODO` в правилах: плоские `<name>.ts` в `application/use-cases/` (этапы 3–4) и
`index.test.ts` (этап 3) — при распиле скоуп станет обязательным.

Нарушений было 33, все — прямые импорты `session`: в 32 файлах `../../state/editor.store.svelte` →
`../../state` (баррель `state`; цикла нет, store не импортирует компоненты) и в `animation-node` —
`../controls/slider.util` → `../controls`. Логику не трогали.

### Направление зависимостей и слои-пакеты (01.12)

`787b041`. Направление — community `eslint-plugin-boundaries` 7.4.5 (`boundaries/dependencies`) плюс
`eslint-import-resolver-typescript` 4.4.5. Кастомный резолвер не понадобился: межслойные импорты идут в
баррели `index.ts`, `.svelte` через слои не импортируются; имена `web/<layer>` резолвятся через
`tsconfig.json` `paths` (ESLint-резолвер, svelte-check, Bun) и `vite-tsconfig-paths` (Vite). Политика:
`entrypoints` → все три слоя, `presentation`/`infrastructure` → `application`, `application` — только себя;
`presentation` → `infrastructure` разрешён двум файлам (store, layout) с `TODO` этапа 5–6; тесты из
правила исключены. `xtc/import-boundaries` остался для баррелей — направление в него не добавляли.

`src/<layer>/package.json` (`web/<layer>`, `private`, `type: module`, зависимости слоя): `application` —
contract (+ toasts в тестах), `infrastructure` — contract, xyflow (типы), toasts в тестах, `presentation` —
contract, toasts, xyflow, svelte, elkjs, uiu, `entrypoints` — svelte. Импорты в `entrypoints` — по имени
пакета (`web/presentation`). `import-x/no-extraneous-dependencies` — в planning, этап 7.

## Проверки

`svelte-check` — 0 ошибок; web `bun test` — 235 pass; `lint` (этап 2) — 0; `vite build` проходит; dev-сервер (vite,
порт 5199) отдаёт 200 на `entrypoints/main.ts`, `app.entrypoint.svelte`, `workspace.layout.svelte`,
`editor.component.svelte`. По всему репо: typecheck всех пакетов, contract 276 / lib 190 / toasts 8 /
server 132 / web 235 — зелёные. В браузере UI не открывали: поведение не проверено глазами, только
сборка, типы, тесты и ответы dev-сервера.

## Решения и запреты на будущее

- Стрелки клавиатуры не трогали: xyflow двигает узлы только в своей копии пропа; комментарий в коде
  и `TODO` владельцу — отдельный заход на этапе 5.
- `layerName` остаётся в `application/use-cases/layers` (от неё зависит `renameLayer`), в
  `labels.hook.ts` не переезжает.
- `bind:nodes` / `bind:edges` не сняты — это этап 5 и переход A → C.
- `session` глобальный до этапа 5–6; store получит UI-состояние, репозиторий — данные тоста.

## Остаток

- Этап 3: `animation` — 18 юс-кейсов плюс хуки; `animation/index.test.ts` распилить на
  `<name>.use-case.test.ts` и `<name>.hook.test.ts`; подписи и `delayRowName` — в `labels.hook.ts`.
- Этап 4: `layers`, `delay`, `history`, `graph`, `groups` на подкаталоги; `application/entities/`.
- Этап 5: порты, `EditorRepository`, DI в `main.ts`, переход A → C (агрегат без полей xyflow,
  односторонние пропы, `onnodedragstop` → `move-nodes`, `selected` картой в store).
- Этапы 6–7: зависимости `workspace.layout` пропсами, DI в `composition-root.ts`, мелочи
  (prettier для svelte в conform, `<leader>in`, ресёрч `paramOf` vs `paramSources`).
