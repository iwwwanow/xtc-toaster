# 2026-12-03 — веб-слои, этап 4: graph

Продолжение `2026-12-02_web-layers-stage-4.md` по плану `journal/backlog/2026-11-30_web-architecture.md`.
`graph.ts` (488 строк) распилен за три захода: правила связей, toast-файл / `emptyFlow` / `createNode`,
меню и подписи. Коммиты `1c46656`, `15599cd`, `addf847`, `b8ef33e`; этап 4 закрыт, `history` остался
этапу 5.

## Сделано

`application/use-cases/graph/` — 11 юс-кейсов классами, у каждого тест рядом:

- правила связей: `can-connect`, `without-taken`, `with-link` (композиция `without-taken`),
  `insert-on-link` (`throughPixels` / `throughDelay` / `throughValue` приватные), `link-onto-node`
  (зовёт `CanConnectUseCase`), `keep-chain` (`CanConnectUseCase` + `WithLinkUseCase`), `leave-copies-behind`;
- toast-файл: `to-toast-file` (`ToToastFileUseCase`), `from-toast-file` (`FromToastFileUseCase`,
  `ToastFileError` рядом);
- `empty-flow` (`EmptyFlowUseCase`) — «clear graph»;
- `create-node` (`CreateNodeUseCase`) — узел левого меню с начальными параметрами.

Общие модули директории: `flow-graph.ts` — только отображения (`toFlow`, `toGraph`, `scopeOf`, `levelOf`,
`ROOT` / `Scope`, `isFixed`); `link.ts` — `linkId` и `pixelLinks`. Баррель `index.ts` отдаёт всё,
`use-cases/index.ts` не менялся. `./groups` импортируют `../graph` — теперь это баррель директории.

`presentation`: `linksUnder` / `parseBezier` / `Rect` — `components/links.util.ts` (геометрия нарисованных
путей, жест мыши); меню (`MENU_NODE_TYPES`, `NODE_TYPE_MIME`, `NODE_HINTS`, `NODE_CATEGORIES`,
`isMenuNodeType`) — `hooks/node-menu.hook.ts`; `NODE_LABELS` — `hooks/labels.hook.ts`, где уже живёт
`nodeLabel`. 21 компонент узла, панель меню и `editor.component.svelte` берут подписи и меню из
`presentation`. `application` о меню не знает; `MenuNodeType` остался типом в `entities`.

Store и `local-storage-persist.repository.ts` держат юс-кейсы модульными константами (`canConnectUseCase`,
`insertOnLinkUseCase`, `keepChainUseCase`, `leaveCopiesBehindUseCase`, `withLinkUseCase`,
`withoutTakenUseCase`, `linkOntoNode`, `createNode`, `emptyFlow`, `toToastFile`, `fromToastFile`) — с
суффиксом там, где у store есть одноимённые методы.

Тесты: `graph.test.ts` разложен по файлам юс-кейсов; `flow-graph.test.ts` — `toFlow` / `toGraph` / строки
раскладки / param links; меню — `presentation/hooks/node-menu.hook.test.ts`; `linksUnder` — свой
`links.util.test.ts`.

Линтер: `eslint/rules/file-name.js` разрешает плоский `.ts` в корне `application/use-cases/graph/` —
`flow-graph.ts` и `link.ts` не юс-кейсы.

## Решения

- **`flow-graph.ts` — не юс-кейс.** `scopeOf` / `levelOf` / `toGraph` / `toFlow` — отображение модели
  редактора в тост и обратно; в `contract` и `entities` не переезжает, use-case-скоупа не получает.
- **Toast-файл — классы, не функции.** Экспорт / импорт — правило тоста («нарушишь — изменится файл
  тоста»), класс держит один публичный `execute`, как все юс-кейсы. `ToastFileError` живёт в
  `from-toast-file.use-case.ts` и реэкспортируется баррелем.
- **`canConnect` зовут только store и `editor.component.svelte`** — композиция юс-кейсов не
  понадобилась: `withoutTaken` внутри `CanConnectUseCase` приватный шаг.
- **`linksUnder` — presentation.** Геометрия по нарисованным путям, правило тоста из неё не выводится.
  `isFixed` остаётся правилом тоста в `flow-graph.ts` (зовут раскладка, `insert-on-link`,
  `leave-copies-behind`, панель выделения).
- **Меню и подписи — presentation**, отдельным механическим коммитом: подпись — показ, а `application` не
  должен знать о левом меню.

## Подводные камни

- **`linkId` без дефиса между источником и хендлом**: `xy-edge__in-cmptop`, а не `xy-edge__in-cmp-top`
  (формула `xy-edge__${source}${sourceHandle}-${target}${targetHandle}`). Ожидания в тестах `withLink`
  сначала были с дефисом — поправлены после прогона.
- **Путь в хуки из компонентов**: из `components/nodes/` `presentation` — это `../../`, а не `../../../`
  (`../../../` ведёт в `src/`). Механическая замена дала 21 ошибку svelte-check — исправлено на
  `../../hooks` (у панели так же).
- **Порядок модулей `graph/`**: `pixelLinks` ушёл в `link.ts`, `flow-graph.ts` импортирует его оттуда,
  юс-кейсы — `flow-graph.ts`. Цикла нет: `link.ts` знает только `entities` / `contract`.
- **Фикстуры в тестах юс-кейсов дублируются** (`fanOut`, `chain`, `grouped` в нескольких файлах) — так же
  сделано в тестах `groups`; общий тестовый модуль не заводили, чтобы не добавлять ещё один плоский
  `.ts` в `application`.
- **`keepChain` зовёт `WithLinkUseCase`, а не фильтрует массив** — поведение прежнее (связь через
  `withoutTaken`, id как у xyflow), но теперь это композиция двух юс-кейсов.

## Проверки

`packages/web`: `bun run lint` — 0, `bun run typecheck` (svelte-check) — 0, `bun test` — 269 pass
(61 файл; было 259/48), `vite build` — 0. Корневой `bun run typecheck` — зелено; `bun run test` —
contract 276, lib 190, toasts 8, web 269, server 132.

В браузере не гоняли: клики по группам (02.12), connect/reconnect, drop на связь, delete с `keepChain`,
Alt + drag, меню и перетаскивание из него, экспорт / импорт тоста, clear graph. Поведение не менялось —
только раскладка кода и вызовы через `execute`.

## Остаток

- **Этап 4 закрыт.** `history` — этап 5, поверх порта (`HistoryRepository`), до тех пор `use-cases/history.ts`
  как есть.
- **Этап 5**: `EditorRepository` + `in-memory-editor.repository.svelte.ts`, DI в `main.ts`,
  переход A → C из «Особо важного пункта» плана: агрегат без полей xyflow, `bind:nodes`/`bind:edges` →
  односторонние пропы, `selected` картой в store, `measured` из `useStore().nodeLookup`, записи через
  юс-кейсы (`move-nodes`, connect/reconnect одной записью, unlink, delete).
- Браузерная проверка групп, правил связей и меню — руками.
