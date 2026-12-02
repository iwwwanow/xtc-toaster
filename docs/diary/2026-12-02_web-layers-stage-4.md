# 2026-12-02 — веб-слои, этап 4: entities, layers, delay

Продолжение рефакторинга `web` по слоям (`docs/backlog/2026-11-30_web-architecture.md`). Сначала разобрано
ревью этапа 3 (правки — в `2026-12-01_web-layers-refactor.md`), затем начат этап 4: `application/entities`
и юс-кейсы для `layers` / `delay`. Коммит `7fd464d` в ветке `refactor/architecture`, запушен.

## Сделано

**`application/entities/`** — модель редактора без типов xyflow: `flow-node.entity.ts` (`FlowPosition`,
`FlowNodeOf<T>`, `FlowNode`), `flow-edge.entity.ts` (`FlowEdge`, `Link`), `flow-group.entity.ts`
(`FlowGroup`), `flow.entity.ts` (`Flow`), `menu-item.entity.ts` (`MenuNodeType`, `MenuItem`). Скоуп
`.entity.ts` добавлен в линтер (`application/entities`). `application/index.ts` теперь отдаёт
`entities` + `use-cases`; `FlowNode`/`FlowGroup`/`Link`/`MenuItem` больше не живут в `graph.ts` /
`groups.ts`. В `application` не осталось ни одного импорта `@xyflow/svelte` — проверено `grep`.

**`use-cases/layers/`** — семь юс-кейсов классами, у каждого свой тест: `add-layer`, `remove-layer`,
`remove-row-edges`, `rename-layer` (+ экспорт `layerName`, им пользуется сам юс-кейс и панель —
подпись и правило одна функция), `toggle-layer`, `set-blend-mode`, `move-row` (общий для строк слоёв и
треков). Компонент и store держат модульные `const addLayer = new AddLayerUseCase()` и зовут `execute`.

**`use-cases/delay/with-free-row`** — `WithFreeRowUseCase`, `nextRowId` и `isLinked` приватные; тест
переехал из `delay.test.ts`.

## Решения

- **`FlowNode` пока несёт ui-поля xyflow** (`selected`, `dragging`, `measured`, `deletable`, `width`,
  `height`, `zIndex`, … — объявлены вручную, без импорта). Это переходное состояние до этапа 5:
  агрегат без них, выделение в store, размеры из `useStore().nodeLookup`. В файле — `TODO(stage 5)`.
- **`sourcePosition`/`targetPosition` в `FlowNode` не объявлены.** Их тип — строковый enum xyflow
  `Position`, литеральный union `"left" | …` ему не присваивается; полей никто не ставит, поэтому
  проще их не иметь.
- **Компоненты больше не типизируют `NodeProps` через `FlowNodeOf`**: `NodeProps` требует
  `Required<Pick<…, 'type' | 'dragging' | …>>`, а `FlowNodeOf` — наша модель. Введён
  `presentation/state/flow-view.util.ts`: `ViewNodeOf<T> = Node<data, T>` — узел в терминах xyflow,
  данные те же контрактные. 26 компонентов переведены на него (`FlowNodeOf` → `ViewNodeOf`, импорт из
  `../../state`). Это и есть будущий `flow-view.util.ts` из целевого дерева.
- **`editor.component.svelte`**: обработчики xyflow (`onnodedrag*`, `ondelete`, `onnodecontextmenu`,
  `linkUnder`) типизированы `Node` из xyflow, `useSvelteFlow<Node, Edge>()` — payload'ы приходят
  xyflow-узлами, а не `FlowNode`.
- **`history` на этап 4 не трогали**: класс держит состояние (`past`/`future`), юс-кейсами
  `undo`/`redo`/`record-step` он станет только поверх порта `HistoryRepository` (этап 5). Записано в
  план.

## Подводные камни

- **`Pick<T, K>` с отсутствующим ключом** ломает `NodeProps`: ошибка была «`width` optional в `Node`,
  но required в `Pick<FlowNodeOf>`», а не «нет поля». Лечится не добавлением полей, а `ViewNodeOf`.
- **Строковый enum не принимает литерал**: `Position.Left` ≠ `"left"` для присваивания — отсюда отказ
  от `sourcePosition`/`targetPosition` в модели.
- Один и тот же `perl`-проход по компонентам дважды вставил `ViewNodeOf` (файлы с отдельным
  `import type { FlowNodeOf }` и с `import { session }`), четыре файла пришлось чинить руками.
- В `graph.ts` массовая замена `Edge` → `FlowEdge` задела и комментарии («xyflow's Connection or an
  FlowEdge being moved») — поправлено.
- `application/index.ts` экспортирует и `entities`, и `use-cases`; `graph.ts`/`groups.ts` больше не
  реэкспортируют эти типы, иначе баррель ругался бы на дубли.

## Проверки

`packages/web`: `bun run lint` — 0, `bun run typecheck` (svelte-check) — 0, `bun test` — 254 pass
(41 файл; было 254/35 — тесты `layers` разложены по юс-кейсам), `vite build` — 0. Корневой
`bun run typecheck` и `bun run test` — зелено (contract 276, lib 190, toasts 8, web 254, server 132).
В браузере не проверяли: `+ layer`, переименование, скрытие, drag строк, `+ track` по проводу, строка
задержки — поведение не менялось, но клики руками не гоняли.

## Остаток

- **Этап 4, остальное**: `graph` (~495 строк) и `groups` (~519) — распил на юс-кейсы/правила; состав
  `groups/` ещё решается (подписи → хук, `groupSelection`/`ungroup` → юс-кейсы, экспонируемые
  параметры → правило тоста). `history` — после порта.
- **Этап 5**: `EditorRepository`, `in-memory-*` репозитории, DI в `main.ts`, A → C: агрегат без ui-полей,
  `keepUi` вон, `bind:nodes`/`bind:edges` → односторонние пропы.
- Этапы 6–7 — presentation/entrypoints, `composition-root.ts`, мелочи.
