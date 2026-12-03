# 2026-12-03 — веб-слои, этап 4: graph, правила связей

Продолжение `2026-12-02_web-layers-stage-4.md` по плану `docs/backlog/2026-11-30_web-architecture.md`.
Три захода: 1 — распил `graph.ts` (488 строк) на правила связей, `graph.test.ts` (1449 строк) разложен по
тестам юс-кейсов; 2 — toast-файл, `emptyFlow` и `createNode`; 3 — механический перенос меню и подписей в
`presentation`. Этап 4 закрыт; `history` остался этапу 5.

## Решения до распила

- `scopeOf`, `levelOf`, `toGraph`, плюс `toFlow`, `emptyFlow`, `createNode`, `ROOT` / `Scope`, `isFixed` и
  левое меню — общий модуль `use-cases/graph/flow-graph.ts`, не юс-кейс: это отображение модели редактора
  в тост и обратно. В `contract` и `entities` не переезжает. `../graph` из `groups/*` теперь баррель
  директории.
- `canConnect` зовут только store и `editor.component.svelte`, композиция юс-кейсов не понадобилась:
  `withoutTaken` внутри `CanConnectUseCase` — приватный шаг.
- `linksUnder` / `parseBezier` — `presentation/components/links.util.ts`: геометрия по нарисованным путям,
  жест мыши. `isFixed` остался правилом тоста в `flow-graph.ts` (зовут раскладка, `insert-on-link`,
  `leave-copies-behind` и панель выделения).
- Toast-файл (`toToastFile` / `fromToastFile` / `ToastFileError`) — заход 2, форма (классы или функции)
  решается на месте.

## Сделано

`application/use-cases/graph/`:

- `can-connect.use-case.ts` — `CanConnectUseCase`;
- `without-taken.use-case.ts` — `WithoutTakenUseCase`;
- `with-link.use-case.ts` — `WithLinkUseCase` (композиция `withoutTaken`);
- `insert-on-link.use-case.ts` — `InsertOnLinkUseCase`, `throughPixels` / `throughDelay` / `throughValue`
  приватные;
- `link-onto-node.use-case.ts` — `LinkOntoNodeUseCase` (зовёт `CanConnectUseCase`);
- `keep-chain.use-case.ts` — `KeepChainUseCase` (`CanConnectUseCase` + `WithLinkUseCase`);
- `leave-copies-behind.use-case.ts` — `LeaveCopiesBehindUseCase`.

Общие модули директории: `flow-graph.ts` (тост ↔ модель, меню пока здесь) и `link.ts` (`linkId`,
`pixelLinks`). Баррель `index.ts` отдаёт всё; `use-cases/index.ts` не менялся.

`graph.test.ts` распилен: у каждого юс-кейса свой тест рядом, оставшееся (toFlow, createNode, toGraph,
toast-файл, emptyFlow, меню, группы в раскладке) — `flow-graph.test.ts`. `linksUnder` — свой
`presentation/components/links.util.test.ts`. Store и `editor.component.svelte` зовут юс-кейсы модульными
константами (`canConnectUseCase`, `insertOnLinkUseCase`, `keepChainUseCase`, `leaveCopiesBehindUseCase`,
`withLinkUseCase`, `withoutTakenUseCase`, `linkOntoNode`) — имена с суффиксом, потому что у store есть
одноимённые методы.

Линтер: `eslint/rules/file-name.js` разрешает плоский `.ts` не только в корне `application/use-cases`, но и
в корне `application/use-cases/graph/` — `flow-graph.ts` и `link.ts` не юс-кейсы. `AGENTS.md` и план
обновлены.

## Подводные камни

- **`linkId` без дефиса между источником и хендлом**: `xy-edge__in-cmptop`, а не `xy-edge__in-cmp-top`
  (формула `xy-edge__${source}${sourceHandle}-${target}${targetHandle}`). Два ожидания в новых тестах
  `withLink` сначала были с дефисом — поправлены после прогона.
- **Порядок импортов в `flow-graph.ts` / `link.ts`**: `pixelLinks` ушёл в `link.ts`, и `flow-graph.ts`
  импортирует его оттуда; юс-кейсы импортируют `flow-graph.ts`. Цикла нет: `link.ts` знает только
  `entities` / `contract`.
- **Фикстуры в тестах юс-кейсов дублируются** (`fanOut`, `chain`, `grouped` в нескольких файлах) — так же
  сделано в тестах `groups`; общий тестовый модуль не заводили, чтобы не добавлять ещё один плоский
  `.ts` в `application`.
- **`keepChain` зовёт `this.withLink`, а не просто фильтрует массив** — поведение прежнее (связь через
  `withoutTaken`, id как у xyflow), но теперь это одна строка композиции двух юс-кейсов.

## Проверки

`packages/web`: `bun run lint` — 0, `bun run typecheck` (svelte-check) — 0, `bun test` — 265 pass
(56 файлов; было 259/48), `vite build` — 0. Корневой `bun run typecheck` — зелено; `bun run test` —
contract 276, lib 190, toasts 8, web 265, server 132.

В браузере не гоняли: connect/reconnect, drop на связь, delete с `keepChain`, Alt + drag, клики по группам
из прошлого захода — поведение не менялось, только раскладка кода и вызовы через `execute`.

## Заход 2: toast-файл, emptyFlow, createNode

Остаток `flow-graph.ts` разложен по юс-кейсам (коммит `15599cd`):

- `to-toast-file.use-case.ts` — `ToToastFileUseCase`; `from-toast-file.use-case.ts` —
  `FromToastFileUseCase` и `ToastFileError` рядом с ним;
- `empty-flow.use-case.ts` — `EmptyFlowUseCase`;
- `create-node.use-case.ts` — `CreateNodeUseCase` (`hasInitialData` и `structuredClone` переехали сюда,
  как `CreateInstanceUseCase` у групп).

**Решение:** toast-файл — классы, не функции: экспорт / импорт — правило тоста («нарушишь — изменится файл
тоста»), а класс держит один публичный `execute`, как все юс-кейсы. `ToastFileError` живёт в файле
`from-toast-file.use-case.ts` и реэкспортируется баррелем. В `flow-graph.ts` остались только отображения
(`toFlow`, `toGraph`, `scopeOf`, `levelOf`, `ROOT` / `Scope`, `isFixed`) — их зовут группы и store.

Store и `local-storage-persist.repository.ts` держат модульные константы (`createNode`, `emptyFlow`,
`toToastFile`, `fromToastFile`) и зовут `execute`; `test-toasts.test.ts` — тоже через класс.

Тесты: `graph.test.ts`-остатки разложены — `to-toast-file.use-case.test.ts` (экспорт, отсутствие `export`
при `{}`, настройки экспорта), `from-toast-file.use-case.test.ts` (round trip, раскладка при импорте,
таблица отказов, param links через файл), `empty-flow.use-case.test.ts`, `create-node.use-case.test.ts`
(начальные параметры, копия матрицы). В `flow-graph.test.ts` остались `toFlow` / `toGraph` / строки
раскладки / param links.

## Заход 3: меню и подписи

Механический перенос (коммит `addf847`): `MENU_NODE_TYPES`, `NODE_TYPE_MIME`, `NODE_HINTS`,
`NODE_CATEGORIES`, `isMenuNodeType` — `presentation/hooks/node-menu.hook.ts`; `NODE_LABELS` — в
`presentation/hooks/labels.hook.ts`, где уже живёт `nodeLabel`. 21 компонент узла и панель меню берут
подписи из `../../hooks`, `editor.component.svelte` — `isMenuNodeType` и `NODE_TYPE_MIME` из `../hooks`.
`application` о меню больше не знает; `MenuNodeType` остался типом в `entities`.

Тесты меню переехали в `presentation/hooks/node-menu.hook.test.ts`: категории, полнота подписей и
подсказок, `isMenuNodeType`, «каждый пункт меню, брошенный как есть, проходит контракт» (через
`CreateNodeUseCase`). В `create-node.use-case.test.ts` остались только начальные параметры.

**Подводный камень:** первая замена пути дала `../../../hooks` — из `components/nodes/` это `src/`, а не
`presentation/`; svelte-check поймал 21 ошибку, исправлено на `../../hooks` (у панели — так же).

## Проверки после заходов 2–3

`packages/web`: `bun run lint` — 0, `bun run typecheck` (svelte-check) — 0, `bun test` — 269 pass
(61 файл), `vite build` — 0. Корневой `bun run typecheck` — зелено; `bun run test` — contract 276,
lib 190, toasts 8, web 269, server 132. В браузере не гоняли: меню, перетаскивание узлов из меню,
экспорт / импорт тоста, clear graph — поведение не менялось.

## Остаток

- **Этап 4 закрыт.** `history` — этап 5, поверх порта.
- **Этап 5**: `EditorRepository`, `in-memory-*`, DI в `main.ts`, A → C; `history` поверх порта.
- Браузерная проверка групп, правил связей и меню — руками.
