# Слои web-приложения: раскладка `packages/web/src`

Цель — три слоя и один способ писать юс-кейс: `application` (юс-кейсы и порты — без состояния,
без сторонних пакетов), `infrastructure` (адаптеры и хранилища), `presentation` (view model,
компоненты, хуки, стили). Согласовано 30.11. После bulk-rename ветка `refactor/architecture` была
красной (236 ошибок `svelte-check`, 10 падающих тестов: испорченные пути импортов); этапы 0–1
закрыты 30.11, ветка снова зелёная.

Состояние на 01.12 (после этапа 3):

- ветка `refactor/architecture` зелёная: `svelte-check` — 0 ошибок, `bun test` — 254 pass,
  `bun run --filter @xtc-toaster/web lint` — код 0, `vite build` проходит, dev-сервер отдаёт страницу,
  entrypoint, layout, editor и хуки animation;
- этап 0 закрыт (`6e08a48`): в `packages/contract` есть `LayerRowId`, `AnimationTrackId`, `DelayRowId`,
  `GraphEdgeId`, `GroupId` — типы от сущностей (`LayerRow["id"]`, …) и схемы `*IdSchema`, без бренда;
  контракт зелёный (`bun test` — 276 pass, из них 6 новых на пустой id), сервер и `lib` тоже;
- этап 1 закрыт (`62fdbf5`) по дереву и именам, кроме того, что отдано следующим этапам: `application/entities/`,
  `application/repositories/` (этап 4–5), подкаталоги `use-cases/{layers,delay,history,graph,groups}` (этап 4),
  `flow-view.util.ts` (этап 5). `session` — модульный binding в `presentation/state/editor.store.svelte.ts`,
  инициализируется из `entrypoints/main.ts` (04.12), уходит на этапе 6. `composition-root.ts` удалён: DI собран
  в `entrypoints/main.ts` на этапе 5, переедет в `composition-root.ts` на этапе 6;
- этап 2 закрыт 01.12 (`475166e`, продолжение — `787b041`): `packages/web/eslint.config.js` (flat config),
  скрипт `lint`. Нейминг (kebab-case, скоуп по дереву), баррели (слой / директория) и запрет сторонних
  пакетов в `application` — проектные правила `packages/web/eslint/rules/` (с этапа 7 — community-плагины,
  см. этап 7); направление зависимостей —
  community `eslint-plugin-boundaries` (`boundaries/dependencies`) с
  `eslint-import-resolver-typescript`. Каждый слой объявлен пакетом (`src/<layer>/package.json`:
  `web/<layer>`, `private`, `type: module`, зависимости слоя), `entrypoints` импортирует по имени
  (`web/presentation`), имена резолвятся через `tsconfig.json` (`paths`). С этапа 7 lint в CI
  (`docker build --target test .` → `bun run lint` в корне);
- этап 3 закрыт 01.12 (`ea24c72`): `animation` — 18 юс-кейсов классами, у каждого свой тест, и пять хуков
  в `presentation/hooks/`; `index.test.ts` распилен, `delayRowName` уехал в `labels.hook.ts` (`trackName`
  удалён 02.12 — потребителей не было), `delay.ts` сократился до `withFreeRow`. Двери, открытые до следующих этапов: `application` компонует свои
  модули напрямую (этап 5), плоские `<name>.ts` в `application/use-cases/` у модулей этапа 4. Тем же днём
  снят `vite-tsconfig-paths`: dev-сервер не резолвил `web/presentation` из `.svelte`-файла (плагин не
  трогает `.svelte`-импортёров без `allowJs`), пути резолвит нативный Vite 8 (`resolve.tsconfigPaths`);
- этап 4 закрыт 03.12 (`1c46656`, `15599cd`, `addf847`): правила связей из `graph.ts` — семь юс-кейсов
  (`use-cases/graph/`), общий `flow-graph.ts` (тост ↔ модель редактора) и `link.ts` — модули директории,
  toast-файл — `ToToastFileUseCase` / `FromToastFileUseCase` (+ `ToastFileError`), `empty-flow` и
  `create-node` — тоже юс-кейсы; `linksUnder` ушёл в `presentation/components/links.util.ts`; меню и
  подписи — в `presentation/hooks/` (`node-menu.hook.ts`, `NODE_LABELS` — в `labels.hook.ts`).
  `graph.test.ts` распилен по юс-кейсам и `flow-graph.test.ts`. `history` остаётся этапу 5 — только
  поверх порта.
- этап 5 начат 03.12: `application/repositories/editor.repository.ts` — порт (`flow` / `write` / `export` /
  `writeExport`), `infrastructure/repositories/in-memory-editor.repository.svelte.ts` — реализация на
  `$state.raw`; store читает и пишет тост только через порт, уровень — по-прежнему `levelIn` /
  `withLevel`.
- переход A → C закрыт 04.12 (`93100a6`, `0e80455`): `FlowNode` — `{ id, type, position, data }`, без
  полей xyflow; `bind:nodes` / `bind:edges` заменены односторонними `flowNodes` / `flowEdges` из
  `FlowView` (`presentation/state/flow-view.util.ts` — модель + карта выделения + `deletable` из
  `isFixed`); `selected` — карта в store по ключу `(уровень, nodeId)`, `measured` не хранится,
  `keepUi` удалён. Жесты — юс-кейсы поверх порта: `move-nodes`, `delete-nodes`, `unlink`,
  `connect-link` (connect и reconnect одной записью). `onbeforeconnect` / `onbeforereconnect` только
  проверяют.
- `history` поверх `HistoryRepository` закрыт 04.12: порт `application/repositories/history.repository.ts` —
  шаг назад / вперёд целым состоянием тоста (`FlowRoot`; `record`, `undo`, `redo`, `settle`, `reset`,
  `canUndo`, `canRedo`); `infrastructure/repositories/in-memory-history.repository.ts` — без рун, хранит
  снимок строкой persist и сравнивает её; юс-кейсы `record-step` / `undo` / `redo` в `use-cases/history/`
  пишут редактор сами, store зеркалит только `canUndo` / `canRedo` и держит выбор уровня при undo
  (`keepLevels`); `setFlow` больше не знает про undo.
- этап 5, DI: 04.12 сборка `InMemoryEditorRepository` / `InMemoryHistoryRepository` и начального состояния
  (`fromSaved(loadSaved()) ?? toFlow(toast2signac)`) переехала из `editor.store.svelte.ts` в
  `entrypoints/main.ts` — до этапа 6 он и есть composition root. Store больше не создаёт репозитории на уровне
  модуля: `Session` собирает `initSession(...)`, а `session` остаётся модульным binding'ом,
  который `main.ts` инициализирует до mount (проп до `WorkspaceLayout` потребовал бы сразу трогать все
  компоненты — это этап 6). Проверено в headless-браузере: default-тост, `clear graph`, Ctrl+Z, кнопки
  undo / redo.
- этап 5, порты сервера и файлов — 05.12: `ImageUploadRepository` (`upload(file)` → id, `HttpImageUploadRepository`),
  `RenderSocketRepository` (`connect` / `render` / `renderAnimation`, id запроса отдаёт адаптер,
  `WsRenderSocketRepository` — бывшие `connectSocket` + `wsUrl`), `FileDownloadRepository`
  (`save(blob, extension)`, `BrowserFileDownloadRepository`). Юс-кейсы `upload-image`, `render-frame`,
  `download-file`, `export-toast` — в `use-cases/editor/`; store держит порт сокета сам (соединение, экспорт
  анимации — его UI-состояние), кадр идёт через `render-frame`. Временная политика линтера для store снята:
  `presentation` больше ничего не импортирует из `infrastructure`. Этап 5 закрыт. Подробности —
  `journal/diary/2026-12-05_web-layers-stage-5-ports.md`.
- 05.12: интерфейсы разделены по природе — `image-upload` / `render-socket` / `file-download` переехали в
  `application/ports/*.port.ts` + `infrastructure/adapters/*.adapter.ts` (`*Port` / `*Adapter`); `editor` /
  `history` / `persist` остались репозиториями. Поведение не менялось.

## Граница ответственности

Правило юс-кейс / хук (согласовано 30.11):

> **Юс-кейс** — правило тоста: нарушишь — изменится файл тоста или картинка.
> **Хук** — правило показа и управления: пиксели, подписи, порядок каналов, жест мышью, playhead.
> Проверка: понадобится ли правило серверу или другому клиенту? Да — application, нет — presentation.

Направление вызовов:

- компонент → юс-кейс или store; store → юс-кейс;
- юс-кейс → репозиторий (`application/repositories/*`) или порт (`application/ports/*`), само правило —
  приватный метод юс-кейса;
- репозиторий реализуется в `infrastructure/repositories/*`, порт — адаптером в `infrastructure/adapters/*`;
- **данные меняет только репозиторий**: юс-кейс их не хранит и не мутирует, он читает через порт,
  считает и просит записать;
- состояние редактора (`nodes`, `edges`, `groups`, `export`) принадлежит `EditorRepository`;
  store в `presentation` держит только UI-состояние (playhead, открытая группа, выделение, drag,
  подсветка дропа) и derived-данные;
- store передаётся пропсами на границе (`<WorkspaceLayout {store}>` → `<Editor {store}>`); внутрь
  поддерева, где компоненты инстанцирует xyflow (`nodeTypes`), — `setContext`/`getContext` с
  типизированным ключом (`presentation/state/editor.context.ts`). Глобального `session` не остаётся.

### Термины

| | что это | данные | внутри |
|---|---|---|---|
| `application/repositories/editor.repository.ts` | репозиторий | нет | методы чтения и записи, объявленные под юс-кейсы |
| `infrastructure/repositories/in-memory-editor.repository.svelte.ts` | реализация репозитория | тост | `$state` nodes / edges / groups / export, снимок |
| `presentation/state/editor.store.svelte.ts` | view model | UI | playhead, открытая группа, выделение, drag, прогресс, ошибки, derived для рендера |

Правило выбора: попадает в файл тоста или в картинку — репозиторий; описывает только то, как сейчас
смотрим и чем управляем — store. UI-состояние может быть входом юс-кейса (кадр для `frame-graph`),
но не хранится в нём.

## Правила

- Имена файлов — `kebab-case.scope.ext`: `.entity.ts` (модель редактора в `application/entities/`),
  `.use-case.ts`, `.component.svelte`, `.layout.svelte`,
  `.store.svelte.ts`, `.context.ts`, `.repository.ts`, `.hook.ts` / `.hook.svelte.ts`, `.util.ts`
  (чистый помощник представления, без рун), `.entrypoint.ts` / `.entrypoint.svelte` (точка входа:
  `main.ts` — скрипт из `index.html`, рядом `app.entrypoint.svelte` и `debug.entrypoint.ts`). Без
  скоупа — `index.ts` и файлы в корне слоя (`composition-root.ts`, `entrypoints/main.ts`).
  `TODO: уточнить слой для чистых помощников представления — .util.ts не окончательное решение`.
  С этапа 2 проверяется линтером (с этапа 7 — `eslint-plugin-check-file`): кебаб-кейс и соответствие
  скоупа дереву; в `application/use-cases/` плоские `.ts` есть только в корне `use-cases/graph/` —
  `flow-graph.ts` и `link.ts` не юс-кейсы, они выписаны в конфиге по именам (новый плоский файл там —
  правка конфига, а не молчаливое разрешение); у `animation`, `layers`, `delay`, `groups`, `history` и
  остальных файлов `graph/` — только `.use-case.ts` и `.use-case.test.ts`.
- Юс-кейс — класс с единственным публичным `execute`; связанные шаги — приватные методы; тест рядом
  (`<name>.use-case.test.ts`), один тест-файл на юс-кейс, порт подменяется фейком.
- Запросы идут через порт так же, как команды: `param-of`, `track-param`, `param-value`, `key-value-at`,
  `frame-graph`, `animated-params` читают состояние репозитория, а не получают массивы.
- Живое состояние держит реализация репозитория (`in-memory-editor.repository.svelte.ts`, руны внутри):
  один владелец, без зеркала в store.
- Композиция юс-кейсов допустима (`track-param` зовёт `track-link` и `param-of`), но это временно:
  в коде — `TODO: пересмотреть композицию — юс-кейс должен работать только с портом`.
- Баррель на директорию — у каждой директории слоя, включая `state/`, `hooks/`, `controls/`, `edges/`
  (в дереве строки `index.ts` не выписаны; на 30.11 баррели есть у всех существующих директорий слоёв).
  С этапа 2 это проверяет линтер (с этапа 7 — `boundaries/dependencies` для слоя и
  `import-x/no-internal-modules` для директории): между слоями — только баррель слоя, внутри
  `presentation` и `infrastructure` — баррель директории; `application` компонует свои модули напрямую
  (TODO этап 4–5, баррель замкнул бы цикл).
  Компоненты реэкспортируются явно
  (`export { default as X } from "./x.component.svelte"`): `export *` не отдаёт default.
- Направление зависимостей (с этапа 2, `boundaries/dependencies`): `entrypoints` → `presentation`,
  `infrastructure`, `application`; `presentation` → `application`; `infrastructure` → `application`;
  `application` — только себя. Запрещено: `application` → `presentation`/`infrastructure`,
  `infrastructure` → `presentation`, `presentation` → `infrastructure` (с 05.12 — без исключений),
  любому → `entrypoints`. Тесты из правила исключены.
- Слой — пакет: `src/<layer>/package.json` (`web/<layer>`, `private`, `type: module`, зависимости
  слоя). В `entrypoints` импорт по имени пакета (`web/presentation`); имена резолвятся через
  `tsconfig.json` (`paths`) — с 01.12 нативно в Vite 8 (`resolve.tsconfigPaths`), потому что
  `vite-tsconfig-paths` не резолвил пути из `.svelte`-файлов без `allowJs`. `import-x/no-extraneous-dependencies` —
  с 05.12, по `package.json` слоя.
- `application` не импортирует ничего, кроме `@xtc-toaster/contract`; xyflow, elkjs, toasts и `node:*` —
  в `presentation`/`infrastructure`/тестах. Свои типы модели (`FlowNode`, `FlowEdge`, `FlowPosition`,
  `FlowGroup`, `Link`, `MenuItem`) — в `application/entities/`, без полей и типов xyflow (`FlowNode` —
  `{ id, type, position, data }` с 04.12).
- Id сущностей — именованные типы от сущности (`AnimationTrackId`, `LayerRowId`, `DelayRowId`,
  `GraphEdgeId`, `GroupId`). Бренд не вводим: id трека и есть id хендла xyflow (`targetHandle` — строка).
- Правило «следующий свободный id» (`layer-N`, `row-N`, `track-N`) пока остаётся тремя копиями,
  у каждой — `TODO: вынести в общий хелпер`.

## Раскладка animation

Сделано 01.12 (этап 3): 18 юс-кейсов, один класс — один публичный `execute`, файл
`<name>.use-case.ts` с тестом рядом. Имена — правило тоста: `add-track` (`AddTrackUseCase`),
`add-linked-track` (`getLinkedTrackIndex` — приватный), `remove-track`, `add-key`, `remove-key`,
`set-key-value`, `move-key`, `set-track-interpolation`, `seed-track`, `move-keys`, `track-link`,
`track-param`, `param-of`, `param-value`, `key-value-at`, `timeline-end`, `frame-graph`
(граф без анимации — `withoutAnimation`), `animated-params` (`hasAnimatedParams`).

Хуки представления — в `presentation/hooks/`: `track-groups.hook.ts` (группы каналов + сводные кадры),
`labels.hook.ts` (подписи параметра, строки группы, строки задержки), `key-drag.hook.ts` (занятые
кадры, кадр под курсором), `timeline.hook.ts` (playhead, переходы по кадрам), `timeline-view.hook.ts`
(px, зум, линейка), плюс `arrange.hook.ts` и `row-drag.hook.svelte.ts`.

`delayRowName` → `delayRowLabel` в `labels.hook.ts`; строка группы (`x +3`) — `paramRowLabel` оттуда же,
имя группы — `nodeLabel` оттуда же (с 02.12), так что дублирование ушло. `trackName` / `trackLabel` удалён:
строку трека рисуют `paramRowLabel` плюс имя группы, отдельного потребителя у него не нашлось.
`delay.ts` сократился до `withFreeRow`. `layerName`
(`application/use-cases/layers/rename-layer.use-case.ts`) остался в `layers/`:
`renameLayer` сравнивает имя с производным, а `application` хук импортировать не может — подпись и
правило там одна функция.

## Раскладка groups

Решено 02.12, перед распилом `groups.ts` (519 строк). Юс-кейсы — в `use-cases/groups/`, по образцу
`animation`/`layers`: один класс — один `execute`, тест рядом. Проверка из «Границы ответственности»:
меняет тост — `application`, только показывает — `presentation`.

`use-cases/groups/`:

- `group-selection.use-case.ts` — `GroupSelectionUseCase`: выделение в группу (Ctrl+G). Отказ — строкой, как
  было; имя `group N` — приватный шаг;
- `ungroup.use-case.ts` — `UngroupUseCase`: инстанс обратно в узлы;
- `without-unexposed.use-case.ts` — `WithoutUnexposedUseCase`: что правка внутри группы отнимает у её
  инстансов (свои значения и связи наружу);
- `exposed-params.use-case.ts` — `ExposedParamsUseCase`: экспонируемые параметры **без подписи** — `id`,
  `node`, `param`, `behind` (узел/параметр за задержками и сдвиг), `type`, `endParam`, `path`, `bounds`,
  `value`;
- `param-bounds-of.use-case.ts` — `ParamBoundsOfUseCase`: границы параметра узла, у инстанса — по
  экспонируемому;
- `own-param-value.use-case.ts` — `OwnParamValueUseCase`: значение в данных узла, у инстанса — своё, иначе
  внутреннего;
- `holds.use-case.ts` — `HoldsUseCase`: группа не держит себя ни на какой глубине;
- `create-instance.use-case.ts` — `CreateInstanceUseCase`: узел-инстанс из левого меню и при `group`.

Модель, а не правило (в `application/entities/`): `FlowRoot` и переходы по уровню `levelIn` / `withLevel` —
`flow.entity.ts`; `isInstance`, `groupOf` — `flow-group.entity.ts`, фабрика инстанса — юс-кейс
`CreateInstanceUseCase`; `groupItem` / `itemGroup` (пункт меню `group:<id>`) —
`menu-item.entity.ts` рядом с `MenuItem`.

Подписи — `presentation/hooks/labels.hook.ts`: `nodeLabel`, `paramName`, `shiftLabel`, плюс
`exposedParamLabel` (имя поля инстанса — `blur.radius`, через задержку `… +2`, через вложенный инстанс
`group 1.rotate.angle`). У `Exposed` больше нет поля `name` — его собирает хук. `stepOf` (шаг слайдера по
границам) — `components/controls/slider.util.ts`. Отказ `groupSelection` по фиксированному узлу остаётся
строкой в юс-кейсе: это пять фиксированных имён (`input`, `output`, `animation`, `group input`,
`group output`), а не подпись тоста.

## Раскладка graph

Решено 03.12, перед распилом `graph.ts` (488 строк). Общий модуль — `use-cases/graph/flow-graph.ts`:
`toFlow`, `toGraph`, `scopeOf`, `levelOf`, `ROOT` / `Scope`, `isFixed`. Это отображение модели редактора в тост
и обратно, а не правило: в `contract` и `entities` не переезжает, use-case-скоупа не получает. `../graph` из
`groups/*` теперь баррель директории.

Юс-кейсы — по одному классу с `execute`, тест рядом:

- `to-toast-file` (`ToToastFileUseCase`) — граф без картины и ui-полей; `from-toast-file`
  (`FromToastFileUseCase`, `ToastFileError`) — те же проверки, что у ws, плюс один input / output и
  уникальные id, картина остаётся в input. Выбраны классы, а не функции: экспорт / импорт — правило тоста
  (решать на месте, 03.12);
- `empty-flow` (`EmptyFlowUseCase`) — «clear graph», input → output, картина остаётся;
- `create-node` (`CreateNodeUseCase`) — узел левого меню с начальными параметрами (`INITIAL_DATA` клонируется);

- `can-connect` (`CanConnectUseCase`) — те же правила, что у сервера, на графе с новой связью; `without-taken`
  внутри — приватный шаг;
- `without-taken` — снимает связь, занявшую таргет, и связь того же параметра;
- `with-link` — связь на место занятой, id как у xyflow;
- `insert-on-link` — узел в связь A → B (`throughPixels` / `throughDelay` / `throughValue` приватные);
- `link-onto-node` — провод на рамку узла, у `layers` — по строке под курсором;
- `keep-chain` — удаление узла с переподключением A → B, каждая новая связь через `canConnect`;
- `leave-copies-behind` — Alt + drag, копии на месте оригинала.

`linkId` и `pixelLinks` — общий `use-cases/graph/link.ts` (плоский `.ts` в корне `graph/` разрешён линтером).
`isFixed` остаётся в `flow-graph.ts`: это правило тоста (кого нельзя удалить и копировать), его зовут раскладка,
`insert-on-link`, `leave-copies-behind` и панель выделения.

`linksUnder` / `parseBezier` (и тип `Rect`) — `presentation/components/links.util.ts`: геометрия по нарисованным
путям, жест мыши; правило тоста из неё не выводится. `canConnect` зовут только store и `editor.component.svelte`,
композиция юс-кейсов не понадобилась.

Меню и подписи — presentation (03.12): `presentation/hooks/node-menu.hook.ts` (`MENU_NODE_TYPES`,
`NODE_TYPE_MIME`, `NODE_HINTS`, `NODE_CATEGORIES`, `isMenuNodeType`) и `NODE_LABELS` — в
`presentation/hooks/labels.hook.ts`, где уже живёт `nodeLabel`. Компоненты узлов берут подпись из
`../../hooks`, панель меню и editor — оттуда же; `application` о меню не знает.

## Дерево

```
packages/web/src/
├─ composition-root.ts                          сборка: порты → юс-кейсы → store (с этапа 6)
├─ entrypoints/
│  ├─ main.ts                                   точка входа index.html: mount + connect + debug
│  ├─ app.entrypoint.svelte                     корневой компонент: <WorkspaceLayout {store} />
│  └─ debug.entrypoint.ts                       ?toast= и DEBUG_IMAGE
├─ application/
│  ├─ entities/                                 FlowNode, FlowEdge, FlowPosition, FlowGroup, Link, MenuItem
│  ├─ repositories/                             репозитории: editor, history, persist
│  ├─ ports/                                    порты: render-socket, image-upload, file-download
│  └─ use-cases/
│     ├─ animation/                             18 юс-кейсов, плоско
│     ├─ layers/                                add-layer, remove-layer, rename-layer, toggle-layer,
│     │                                         set-blend-mode, move-row, remove-row-edges
│     ├─ delay/                                 with-free-row
│     ├─ editor/                                save-editor, load-editor, upload-image, render-frame,
│     │                                         download-file, export-toast
│     ├─ history/                               undo, redo, record-step
│     ├─ graph/                                 flow-graph (тост ↔ модель), link (id), can-connect, without-taken,
│     │                                         with-link, insert-on-link, link-onto-node, keep-chain,
│     │                                         leave-copies-behind, to-toast-file, from-toast-file + ToastFileError,
│     │                                         empty-flow, create-node, move-nodes, delete-nodes, unlink,
│     │                                         connect-link (connect и reconnect)
│     └─ groups/                                group-selection, ungroup, without-unexposed, exposed-params,
│                                               param-bounds-of, own-param-value, holds, create-instance
├─ infrastructure/
│  ├─ repositories/
│  │  ├─ in-memory-editor.repository.svelte.ts  живое состояние редактора
│  │  ├─ in-memory-history.repository.ts
│  │  └─ local-storage-persist.repository.ts    было persist.ts
│  └─ adapters/
│     ├─ ws-render-socket.adapter.ts            было socket.ts
│     ├─ http-image-upload.adapter.ts           было upload.ts
│     └─ browser-file-download.adapter.ts       было files.ts
└─ presentation/
   ├─ state/
   │  ├─ editor.store.svelte.ts                 было session.svelte.ts
   │  ├─ editor.context.ts                      setContext/getContext для компонентов nodeTypes
   │  ├─ flow-view.util.ts                      домен + UI-карта → узлы и связи xyflow (FlowView; deletable, selected)
   │  └─ rendered.util.ts                       base64 png → blob для <img> и скачивания (с 05.12)
   ├─ layouts/workspace.layout.svelte           было common-workspace.layout.svelte
   ├─ styles/app.css
   ├─ hooks/                                    см. «Раскладка animation»; labels.hook.ts (NODE_LABELS),
   │                                            node-menu.hook.ts (меню)
   └─ components/
      ├─ editor.component.svelte
      ├─ links.util.ts                          связи под рамкой узла (геометрия нарисованных путей)
      ├─ edges/wire.component.svelte
      ├─ nodes/<type>-node.component.svelte     ×26, nodeTypes в nodes/index.ts
      ├─ controls/slider.component.svelte + slider.util.ts
      └─ panels/<name>-panel.component.svelte   ×7
```

Дерево — целевое. На 05.12 в нём есть `application/repositories/` (`EditorRepository`, `HistoryRepository`,
`PersistRepository`), `application/ports/` (`ImageUploadPort`, `RenderSocketPort`, `FileDownloadPort`), оба
`in-memory-*` (`InMemoryEditorRepository` — с этапа 5, `InMemoryHistoryRepository` — 04.12),
`LocalStoragePersistRepository` (04.12), `HttpImageUploadAdapter`, `WsRenderSocketAdapter`,
`BrowserFileDownloadAdapter` (05.12), `use-cases/groups` (02.12), `use-cases/graph` (03.12; с 04.12 — ещё
четыре жеста), `use-cases/history` и `use-cases/editor` (04.12 — save / load; 05.12 — upload-image,
render-frame, download-file, export-toast), `composition-root.ts`, `entrypoints/debug.entrypoint.ts` и
`editor.context.ts` (05.12, этап 6).
`presentation/hooks/` с этапа 3 держит все хуки animation, а с этапа 4 — ещё
подписи групп и узлов (`labels.hook.ts`) и меню (`node-menu.hook.ts`); `flow-view.util.ts` появился на
этапе 4 (`ViewNodeOf` — узел в терминах xyflow для компонентов), с 04.12 — `FlowView`: односторонние
узлы и связи для SvelteFlow; `links.util.ts` — на этапе 4 (`linksUnder` из `graph.ts`);
`rendered.util.ts` — 05.12 (`base64ToBlob` переехал из infrastructure: декодирование png для `<img>`).

## Этапы

0. Контракт: именованные id сущностей. Сделано 30.11 — `*IdSchema` + типы от сущностей, без бренда.
1. Структура: раскладка по дереву, баррели, импорты, `index.html` → `entrypoints/main.ts`.
   Сделано 30.11. Mount + connect + debug переехали из `composition-root.ts` в `entrypoints/main.ts`,
   сам `composition-root.ts` удалён: DI собирается на этапе 5 прямо в `main.ts`, этап 6 выносит его в
   `composition-root.ts`. `TOASTS_DIR` в `test-toasts.test.ts` смотрит в корневой `tests/toasts`.
2. eslint: нейминг (kebab-case + скоуп), баррели, запрет сторонних пакетов в `application`, плагин для
   svelte. Сделано 01.12 — нейминг и баррели проектными правилами (`packages/web/eslint/rules/`), им нужны
   скоуп по дереву и type-only исключение; направление — community `eslint-plugin-boundaries`, слои —
   пакеты с `package.json`, импорты в `entrypoints` — по имени. Логику не меняли: 33 нарушения — импорты
   вглубь директорий, все переведены на баррели (`../../state` — 32 файла, `../controls` — один).
   В CI — с этапа 7 (`docker build --target test .` → `bun run lint`).
3. `animation`: юс-кейсы, хуки. Сделано 01.12 (`ea24c72`): 18 юс-кейсов классами, у каждого свой тест,
   пять хуков в `presentation/hooks/`, `index.test.ts` распилен на них; `delayRowLabel` / `paramRowLabel` —
   в `labels.hook.ts` (`trackLabel` удалён 02.12 как мёртвый), от `delay.ts` остался `withFreeRow`. Линтер:
   снят обход `index.test.ts`, плоские `.ts` разрешены только модулям этапа 4. Побочно — снят
   `vite-tsconfig-paths`.
4. `layers`, `delay`, `history`, `graph`, `groups` + `application/entities`. Сделано 02.12 (`7fd464d`,
   вторая половина — `2f8d074`): `entities/`
   `*.entity.ts` без xyflow (`FlowNode`, `FlowEdge`, `FlowPosition`, `FlowGroup`, `Flow`, `Link`,
   `MenuNodeType`/`MenuItem`, плюс модель `FlowRoot` / `levelIn` / `withLevel`, `isInstance` / `groupOf`,
   `groupItem` / `itemGroup`); `use-cases/layers/` — 7 юс-кейсов классами, `use-cases/delay/` —
   `WithFreeRowUseCase`, `use-cases/groups/` — 8 юс-кейсов, подписи групп ушли в
   `presentation/hooks/labels.hook.ts`, `stepOf` — в `controls/slider.util.ts`; `application` больше не
   импортирует xyflow. Компоненты получают узел
   в терминах xyflow через `ViewNodeOf` из `presentation/state/flow-view.util.ts`, двойной
   `bind:nodes`/`bind:edges` пока на месте — этап 5. Закрыто 03.12 (`1c46656`, `15599cd`, `addf847`):
   `use-cases/graph/` — семь юс-кейсов связей, toast-файл (`ToToastFileUseCase` / `FromToastFileUseCase`,
   `ToastFileError`), `EmptyFlowUseCase`, `CreateNodeUseCase`, общий `flow-graph.ts` и `link.ts`;
   `linksUnder` → `presentation/components/links.util.ts`; меню → `presentation/hooks/node-menu.hook.ts`,
   `NODE_LABELS` → `labels.hook.ts`; `graph.test.ts` распилен по юс-кейсам. `history` — этап 5, только
   поверх порта.
5. Store и порты: `EditorRepository`, DI в `main.ts` (до этапа 6 он и есть composition root),
   юс-кейсы поверх портов
   (`save-editor`, `load-editor`, `upload-image`, `render-frame`, `download-file`, `export-toast`),
   и переход A → C из раздела «Особо важный пункт». Порт и `InMemoryEditorRepository` — 03.12,
   A → C — 04.12 (`93100a6`, `0e80455`): односторонние `flowNodes` / `flowEdges` (`FlowView`),
   выделение картой в store, `measured` из xyflow, `keepUi` удалён, жесты — `move-nodes`,
   `delete-nodes`, `unlink`, `connect-link`. `history` — 04.12: `HistoryRepository` +
   `InMemoryHistoryRepository`, юс-кейсы `record-step` / `undo` / `redo`, snapshot по-прежнему из
   `EditorRepository.flow`. DI — 04.12: сборка репозиториев и начального состояния в `entrypoints/main.ts`;
   `session` — модульный binding до этапа 6.
   `save-editor` / `load-editor` — 04.12: порт `PersistRepository` (`load` / `save` целым тостом),
   `LocalStoragePersistRepository` — его реализация, формат и хранилище внутри адаптера; `toSaved` / `fromSaved`
   остались в нём как формат шага истории, `loadSaved` / `save` ушли в методы адаптера. `main.ts` открывает тост
   через `LoadEditorUseCase`, store пишет через `SaveEditorUseCase`, пауза 300 мс — в `workspace.layout.svelte`
   (`session.save()` заодно пишет шаг истории). Подводные камни и проверки —
   `journal/diary/2026-12-04_web-layers-stage-5-persist.md`.
   Порты upload / render / файлов — 05.12: `ImageUploadRepository`, `RenderSocketRepository`,
   `FileDownloadRepository` с адаптерами `HttpImageUploadRepository`, `WsRenderSocketRepository`,
   `BrowserFileDownloadRepository`; юс-кейсы `upload-image`, `render-frame`, `download-file`, `export-toast`
   в `use-cases/editor/`. Store держит порт сокета сам (соединение, экспорт анимации), кадр шлёт
   `RenderFrameUseCase`; `initSession` принимает объект зависимостей. `base64ToBlob` переехал в
   `presentation/state/rendered.util.ts`. Этап 5 закрыт; подробности — `journal/diary/2026-12-05_web-layers-stage-5-ports.md`.
- этап 6 — 05.12: сборка (адаптеры + начальный тост + `Session`) переехала из `entrypoints/main.ts`
   в `src/composition-root.ts` (`composeSession()`); `main.ts` монтирует страницу, зовёт `connect()` и
   `applyDebug()`, debug-биты (`?toast=`, `DEBUG_IMAGE`) — в `entrypoints/debug.entrypoint.ts`. Глобального
   `session` / `initSession` больше нет: `main.ts` монтирует `app.entrypoint.svelte` с пропом `session`, дальше
   `<WorkspaceLayout {session}>` → `<Editor {session}>`; компоненты, которые инстанцирует xyflow (`nodeTypes`,
   `edgeTypes`), а также `Slider` берут store из `presentation/state/editor.context.ts`
   (`setEditorSession` в Editor, `getEditorSession` в компонентах), панели — пропсами. Подробности —
   `journal/diary/2026-12-05_web-layers-stage-6-presentation.md`.
6. Presentation и entrypoints: `workspace.layout.svelte` получает зависимости пропсами; DI из `main.ts`
   переезжает в `composition-root.ts`, mount/connect/debug остаются в `entrypoints/`. Сделано 05.12:
   `composition-root.ts` (`composeSession()` — адаптеры портов, начальный тост, store), `entrypoints/main.ts` —
   mount + `connect()` + `applyDebug()`, `entrypoints/debug.entrypoint.ts` — `?toast=` и `DEBUG_IMAGE`;
   `session` идёт пропсами (`app.entrypoint.svelte` → `WorkspaceLayout` → `Editor`), в поддереве xyflow —
   `editor.context.ts`; глобального `session` больше нет.
7. Мелочи: prettier для svelte в conform, `<leader>in` убрать, ресерч `paramOf` vs `paramSources`,
   `import-x/no-extraneous-dependencies` по `package.json` слоёв (`includeTypes` не включать, пока xyflow
   в `application` type-only — этапы 4–5); заменить локальные `xtc/file-name` / `xtc/import-boundaries`
   на community-плагины (`eslint-plugin-check-file`, boundaries entry points / `import-x/no-internal-modules`).
   Плюс стрелки клавиатуры через `move-nodes` (`editor.component.svelte`, `TODO(владелец)`) — отдельным заходом.
   - `import-x/no-extraneous-dependencies` — 05.12: правило берёт ближайший `package.json`, поэтому слои
     проверяются по своим `src/<layer>/package.json` без `packageDir`. Нарушений в коде не было: единственный
     отчёт — `entrypoints` импортируют `web/presentation`, а это баррель слоя из `tsconfig.json` `paths`,
     не npm-пакет; он объявлен внутренним (`import-x/internal-regex: "^web/"`), направление смотрит
     `boundaries/dependencies`. `devDependencies` слоя — тестовые: в исходниках запрещены, в `*.test.ts`
     разрешены вторым блоком конфига. `includeTypes` включён — xyflow ушёл из `application` ещё на этапе 4.
   - community-плагины — 05.12: `packages/web/eslint/` (правила `xtc/file-name`, `xtc/import-boundaries` и
     плагин) удалён, конфиг — только `check-file`, `boundaries`, `import-x`. Имена:
     `check-file/filename-naming-convention` — глобальный паттерн-allowlist (kebab, известный скоуп;
     в `nodes/`/`panels/` — `-node`/`-panel`) плюс `check-file/folder-match-with-fex` — скоуп → директории;
     плоские модули корня `use-cases/graph/` выписаны в списке `PLAIN`. Импорты: точки входа —
     `boundaries/dependencies` с `fileInternalPath: "index.ts"`, пакеты — тот же `boundaries/dependencies`
     с `checkAllOrigins: true` (`application` — только `@xtc-toaster/contract`), баррели директорий внутри
     `presentation`/`infrastructure` — `import-x/no-internal-modules` (`allow` — `**/…/index.ts`,
     `**/application/**` для прямой композиции, `web/*`, `svelte/*`, `elkjs/**`, `**/*.css`). Тесты — свои
     блоки: направление и пакеты свободны, баррели остаются. Подводные камни: `check-file` матчит имя без
     последнего расширения; `folder-match-with-fex` требует glob и в ключе, и в значении (`@(main).ts`,
     `@(src)/`); `no-internal-modules` не понимает «баррель, если он есть», поэтому правило опирается на то,
     что баррель есть у каждой директории `presentation`/`infrastructure`. Поведение сверено 10 пробниками
     (скоуп, директория, kebab, `-node`, `main.ts`, `composition-root.ts`, плоский файл в graph, три
     запрещённых импорта, глубокий импорт в тесте). Подробности — `journal/diary/2026-12-05_web-layers-stage-7.md`.
   - lint в CI — 05.12: корневой скрипт `bun run lint` (`bun run --filter '*' lint` — гоняет только пакеты,
     у которых скрипт есть), `Dockerfile` `test`-этап — `bun run typecheck && bun run lint && bun run test`,
     job `release.yml` переименован в «Typecheck, lint & test». Локально тот же вход — `docker build
     --target test .`, красный lint останавливает релиз так же, как красный тест.
   - стрелки клавиатуры — сделано 05.12. Исследование: `@xyflow/svelte` 1.7 ловит `Arrow*` на
     сфокусированном узле (`NodeWrapper.onKeyDown` → внутренний `moveSelectedNodes`) и меняет только свою
     копию пропа `nodes`, события наружу нет — позиция теряется при любой следующей записи в репозиторий
     (drag, undo, save / перезагрузка), в историю и тост-файл не попадает. Встроенный шаг — 5 px, Shift —
     20 px (`snapGrid` нет, база 5; в дневнике этапа 7 было записано 1/4 — исправлено). Решения владельца:
     шаг тот же, 5 / 20 px; двигать всё выделение без фокуса на узле; серия нажатий — один шаг undo, как
     drag. Сделано: `presentation/hooks/arrow-move.hook.ts` (`arrowDelta`) + тест;
     `Arrow*` ловит `onkeydown` в `workspace.layout.svelte` рядом с Ctrl+Z — мимо
     `input`/`textarea`/`select`/`contenteditable` и `[role="slider"]`, без Ctrl/Alt/Meta, с
     `preventDefault`; новые позиции считаются от `session.selectedNodes` и пишутся `session.moveNodes` —
     тот же `MoveNodesUseCase`, что у `onnodedragstop`; у `SvelteFlow` `disableKeyboardA11y` — встроенный
     нюдж выключен, двух источников истины нет. Серия укладывается в 300-мс паузу сохранения и становится
     одним шагом истории. Проверено headless (CDP, dev-стек): клик по узлу, 3×`→` → +15 px в репозитории и в
     DOM, один Ctrl+Z откатывает всю серию, позиция переживает перезагрузку; фокус в
     `Slider` стрелку не отдаёт. `TODO(владелец)` из `editor.component.svelte` снят. Подробности —
     `journal/diary/2026-12-05_web-layers-arrows.md`.

## Особо важный пункт: этап 5, переход A → C

**Закрыт 04.12** (`93100a6`, `0e80455`). Как было устроено и что именно снято — ниже, это запись решения;
подводные камни и проверки — `journal/diary/2026-12-04_web-layers-stage-5-a-to-c.md`.

Было: агрегат репозитория держал `FlowNode` целиком, включая `measured` / `selected` / `dragging`, и
xyflow писал их через `bind:nodes` и `bind:edges`. Это **размывало ответственность слоёв и
инкапсуляцию**: presentation писал в агрегат мимо юс-кейсов, агрегат был описан в терминах UI-фреймворка,
`keepUi` переносил UI-поля при каждой замене уровня.

На этапах 1–4 это осознанное временное состояние — иначе структуру не разложить. **Этап 5 обязан его
закрыть**; механика сверена с исходниками `@xyflow/svelte` 1.7.0:

- агрегат = `{ id, type, position, data }`, без полей xyflow;
- `selected` — карта в store по ключу `(уровень, nodeId)`, из `onselectionchange` (payload содержит и
  узлы, и рёбра); `dragging` — эфемерное, сбрасывается в конце жеста, при замене уровня и undo, не
  восстанавливается;
- `measured` **не храним вовсе**: события измерения у xyflow нет (`NodeEvents` — только click,
  contextmenu, drag*, pointer*), размеры живут во внутреннем сторе — читать через `useStore().nodeLookup`
  там, где они нужны (elk-раскладка, `fitView`), и ждать `useNodesInitialized`;
- `deletable` вычисляется при склейке из `isFixed(type)` в `presentation/state/flow-view.util.ts`;
- `bind:nodes` / `bind:edges` → односторонние `nodes={flowNodes}` / `edges={flowEdges}` из
  `flow-view.util.ts`: xyflow получает массив из репозитория и UI-карты, а свои изменения пишет в свою
  же копию пропа (`initial-store.svelte.js` — геттер/сеттер над пропом, отдельного массива у стора
  нет) — наружу они не уходят, каждая запись направляется в юс-кейс:
  - `onnodedragstop` → `move-nodes`; payload — позиции **всех** узлов жеста, уже финальные
    (`XYDrag.stopDrag`: `updateNodePositions` → `getEventHandlerParams`), при групповом drag
    `targetNode === null` (`NodeSelection.svelte`), drop-на-связь и delete остаются одной исторической
    операцией;
  - во время жеста репозиторий не трогаем, кроме `dragstart`/`dragstop`: любая запись заменяет весь
    набор узлов и откатывает их позиции к до-жестовым (сейчас безопасно только потому, что
    `leaveCopiesBehind` на `dragstart` пишет при совпадающих позициях);
  - `ondelete` → юс-кейс удаления (сейчас делает только `keepChain`); `deleteElements({ nodes })` из
    drop-зон — тот же юс-кейс, а не хелпер xyflow;
  - `onbeforeconnect` / `onbeforereconnect` — только проверка (возвращают `null`, чтобы отказать);
    `onconnect` / `onreconnect` — один юс-кейс и одна запись: снятие занятого таргета, первый ключ
    трека, значение и само ребро применяются вместе, иначе между записями односторонний проп
    перезаписывается без новой связи. Порядок в `Handle.svelte` — `onbeforeconnect` → внутренний
    `addEdge` → `onconnect`; внутреннее ребро исчезает при перезаписи пропа из репозитория, id ребра
    задаёт юс-кейс;
  - `onreconnectend` в пустоту (`editor.component.svelte:282`) — отдельная ветка unlink: ребро снимает
    юс-кейс, а не фильтр массива в компоненте;
  - стрелки клавиатуры на этапе 5 **не трогаем** (решено 30.11): их двигают `moveSelectedNodes` из
    `NodeSelection`/`NodeWrapper` (без `stopPropagation`), позиции остаются в копии пропа и теряются
    при следующей записи в репозиторий. Сегодня они сохраняются через `bind:nodes`, после этапа 5 —
    нет. В коде — комментарий «стрелки работают так, позиции живут только в копии xyflow; TODO
    (владелец): перевести на `move-nodes`», разбор — отдельным заходом; **05.12 переведены** — см. этап 7,
    `journal/diary/2026-12-05_web-layers-arrows.md`;
- карта `selected` живёт по уровню: одинаковые id узлов в разных group definitions валидны (каждая
  definition проверяется отдельно), поэтому ключ — `(levelId | root, nodeId)`; хранить при undo/redo и
  переключении уровня, очищать при import/clear и удалении группы;
- `group-selection` и `ungroup` сейчас сами ставят `selected: true` (инстанс и восстановленные узлы);
  после очистки агрегата юс-кейсы возвращают affected ids, а store применяет выделение — `ungroup`
  сейчас новых id наружу не отдаёт;
- выделение после undo удаления не восстанавливается: delete очищает выделение, undo его не воскрешает —
  текущее поведение сохраняем;
- `keepUi` удаляется: `selected` берётся из карты store, `measured` — из xyflow.

Сделано 04.12: `FlowNode` — `{ id, type, position, data }`; `flowNodes` / `flowEdges` собирает `FlowView`
(модель + карта выделения + `deletable` из `isFixed`; объект узла переиспользуется, пока узел тот же);
выделение — `Map<уровень | null, { nodes, edges }>` в store, из `onselectionchange`; `group-selection`
принимает размеры из xyflow аргументом, `ungroup` отдаёт восстановленные id — store их выделяет;
записи xyflow — юс-кейсы `move-nodes`, `delete-nodes`, `unlink`, `connect-link` (connect и reconnect
одной записью, id ребра задаёт юс-кейс). Стрелки клавиатуры тогда остались на копии xyflow; 05.12
переведены на `move-nodes` (`disableKeyboardA11y` + `arrow-move.hook.ts`) — см. этап 7.

Если этап 5 откладывается или теряется, запись в агрегат мимо юс-кейсов остаётся, и правило
«данные меняет только репозиторий» не выполняется — вся модель слоёв держится на этом переходе.

## Не решено

- **`groups/` решён 02.12** — состав в «Раскладка groups»: юс-кейсы `group-selection`, `ungroup`,
  `without-unexposed`, `exposed-params`, `param-bounds-of`, `own-param-value`, `holds`, `create-instance`;
  подписи — в `labels.hook.ts` (`Exposed` без `name`), `stepOf` — в `slider.util.ts`.
- **`graph/` решён и закрыт 03.12** — состав в «Раскладка graph»: семь юс-кейсов связей, toast-файл
  классами (`ToToastFileUseCase` / `FromToastFileUseCase`, `ToastFileError`), `EmptyFlowUseCase`,
  `CreateNodeUseCase`; меню и подписи — `presentation/hooks/node-menu.hook.ts` и `labels.hook.ts`.
  `toFlow` / `toGraph` / `scopeOf` / `levelOf` остались общим модулем `flow-graph.ts`.
- **`history` решён 04.12** — класс с состоянием ушёл из `application`: порт `HistoryRepository` держит
  шаги целыми состояниями тоста (`record` / `undo` / `redo` / `settle` / `reset`, `canUndo` / `canRedo`),
  формат снимка — дело адаптера (`in-memory-history.repository.ts` хранит строку persist), юс-кейсы
  `undo` / `redo` / `record-step` пишут редактор. `settle` и `reset` остались методами порта, их зовёт
  store (`amendHistory` — раскладка после import / clear, `restartHistory` — debug-тост / картинка).
- `param-of`: ресерч 01.12 — к контрактному `paramSources` сводится, но не один к одному: тот отдаёт
  `NodeId`, а подписям и `paramBoundsOf` нужен сам `FlowNode`, и граф пришлось бы собирать на каждый
  вызов (строка трека, строка задержки). Выгодно, когда граф уже держит репозиторий, — этап 5. На этапе 7
  не трогали: возможное упрощение, не блокер.
- ~~Стрелки клавиатуры: после снятия `bind:nodes` их позиции не сохраняются — перевести на `move-nodes`
  отдельным заходом, решает владелец.~~ Закрыто 05.12: `disableKeyboardA11y` + `arrow-move.hook.ts`,
  запись через `move-nodes` — `journal/diary/2026-12-05_web-layers-arrows.md`.

## Ревью 30.11: принято / отклонено

Принято 7 блокеров: нет события `onnodemeasure` (размеры читаем из `useStore().nodeLookup`);
`bind:edges` и обходные записи delete/connect/reconnect/клавиатуры; область и жизненный цикл UI-карты
(одинаковые id в разных уровнях, import/clear с `keep=false`); сломанный `TOASTS_DIR` после переноса
теста; противоречие этапов 1 и 6 про entrypoint; маппинг xyflow в `application` и `deletable` там же;
числа — 14 файлов с импортом xyflow (в `application/`; во всём `src` — 50) и 26 типов узлов, не 27.
Принято 4 edge-кейса: групповой drag с
`targetNode === null`, выделение из group/ungroup, эфемерный `dragging`, тесты хуков при распиле
`index.test.ts`. Отклонено: нет, все пункты подтвердились по коду и исходникам 1.7.0. Не проверено
прогоном в браузере: порядок `onselectionchange` и derived-массивов при undo — ветка пока не
запускается (236 ошибок `svelte-check`, 10 падающих тестов).

Решено после ревью: store — гибрид пропсы на границе + `setContext`/`getContext` внутри поддерева
xyflow (глобального `session` не остаётся); выделение после undo удаления — как сейчас; `.util.ts` —
временный скоуп с `TODO` на уточнение слоя.

## Ревью 30.11, второе: принято / отклонено

Принято по коду и исходникам 1.7.0: `nodes`/`edges` — `$bindable`-пропы, своего массива у стора нет
(«снять binding'и» переписано в односторонние пропы); `NodeSelection` и `NodeWrapper` двигают узлы
через `moveSelectedNodes` без `stopPropagation`; `onbeforeconnect` делает три записи, `onconnect` идёт
после внутреннего `addEdge`; unlink перетаскиванием — `editor.component.svelte:282`. В текст дерева и
правил: `.entrypoint` в списке скоупов, баррель на каждую директорию слоя, «14 файлов» — это
`application/` (во всём `src` — 50). Отклонено: `layerName` в `labels.hook.ts` — `renameLayer`
сравнивает имя с производным, а `application` хук импортировать не может. Проверено дополнительно:
позиции в payload `onnodedragstop` финальные (`XYDrag.stopDrag` → `getEventHandlerParams`); коллизий
имён `*Id` с `contract` нет (там только `NodeId`/`ImageId`), `bun test` в `packages/contract` — 270
pass. Не проверено прогоном: порядок `onselectionchange` и derived-массивов при undo.

Решено после второго ревью: протокол этапов 1/5/6 однозначный (DI собирается в `main.ts` на этапе 5,
переезжает в `composition-root.ts` на этапе 6); connect/reconnect — одна запись в репозиторий; во
время жеста записей нет; стрелки клавиатуры не трогаем — поведение фиксируем комментарием и `TODO`
владельцу.
