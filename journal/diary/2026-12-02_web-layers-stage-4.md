# 2026-12-02 — веб-слои, этап 4: entities, layers, delay, groups

Продолжение рефакторинга `web` по слоям (`journal/backlog/2026-11-30_web-architecture.md`). Сначала разобрано
ревью этапа 3 (правки — в `2026-12-01_web-layers-refactor.md`), затем начат этап 4: `application/entities`
и юс-кейсы для `layers` / `delay`, во второй половине — для `groups`. Коммиты `7fd464d`, `2f8d074`
и `5ed31ee` в ветке `refactor/architecture`, запушены.

## Первая половина: entities, layers, delay

### Сделано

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

### Решения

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

### Подводные камни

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

### Проверки

`packages/web`: `bun run lint` — 0, `bun run typecheck` (svelte-check) — 0, `bun test` — 254 pass
(41 файл; было 254/35 — тесты `layers` разложены по юс-кейсам), `vite build` — 0. Корневой
`bun run typecheck` и `bun run test` — зелено (contract 276, lib 190, toasts 8, web 254, server 132).
В браузере не проверяли: `+ layer`, переименование, скрытие, drag строк, `+ track` по проводу, строка
задержки — поведение не менялось, но клики руками не гоняли.

## Вторая половина: groups

Состав `groups/` решён до распила и записан в план (раздел «Раскладка groups»): юс-кейсы классами,
подписи — в хук. `groups.ts` (519 строк) распилен на восемь юс-кейсов с тестами рядом — по образцу
`animation`/`layers`. Коммит `2f8d074`. Восемь юс-кейсов:

- `group-selection` (`GroupSelectionUseCase`, `Grouped`), `ungroup`, `without-unexposed` — правки тоста;
- `exposed-params` (`Exposed` — данные без имени), `param-bounds-of`, `own-param-value`, `holds` — запросы;
- `create-instance` — фабрика узла-инстанса; её зовут левое меню и `groupSelection`.

Правило «юс-кейс или хук» проверено на каждой функции: подписи (`nodeLabel`, `paramName`, `shiftLabel`,
`exposedParamLabel`) ушли в `presentation/hooks/labels.hook.ts`, `stepOf` — в
`components/controls/slider.util.ts` (шаг слайдера — показ). Модель, а не правило, легла в
`application/entities/`: `FlowRoot`, `levelIn`/`withLevel` (`flow.entity.ts`), `isInstance`/`groupOf`
(`flow-group.entity.ts`), `groupItem`/`itemGroup` (`menu-item.entity.ts`).

### Решения

- **`Exposed.name` больше нет.** Подпись поля инстанса собирает `exposedParamLabel` из данных: у `Exposed`
  теперь `behind` — узел, параметр и сдвиг за задержками (`{ node, param, shift }`), — а `type`, `endParam`,
  `path`, `bounds`, `value` остались как были. Имена через вложенный инстанс (`group 1.rotate.angle`)
  собираются рекурсией в хуке, поведение подписей не изменилось (тесты `labels.hook.test.ts`).
- **Отказ `groupSelection` остаётся строкой в юс-кейсе**: подставить `nodeLabel` он не может (это
  presentation), поэтому фиксированные узлы названы пятью именами (`input`, `output`, `animation`,
  `group input`, `group output`) в приватной карте. Текст отказов не изменился.
- **`createInstance` — юс-кейс, а не функция**, иначе фабрике негде жить по правилам имён: `*.entity.ts`
  тестового скоупа не имеет. `nextGroupName` стал приватным шагом `GroupSelectionUseCase`.
- **`groupSelection` по-прежнему ставит `selected`/`dragging`/`deletable` и читает `measured`** (`boxOf`, позиция
  group output): это ровно то, что снимает этап 5, — в файле `TODO(stage 5)`. `ungroup` для угла берёт
  только позиции (`cornerOf`), `measured` ему не нужен.

### Подводные камни

- **`Exposed` ломал тесты подписями.** В `groups.test.ts` имена проверялись вместе с данными; после распила
  тесты юс-кейсов проверяют `behind`/`path`/`endParam`, а имена — `labels.hook.test.ts` (там уже был
  `paramLabel`, добавился `exposedParamLabel` и `nodeLabel`).
- **`withoutUnexposed` оставляет `params: {}`**, когда снимает все значения инстанса, — ожидания тестов
  пришлось уточнить (`{ group: "g2", params: {} }`), это же поведение было и раньше.
- **Фикстура `ungroup`**: у `scale` параметры `x`/`y`, а не `factor`; `toGraph` падал на `data.y`. Плюс
  локальный хелпер `position = (id) => find(({ id }) => id === id)` сравнивал id сам с собой — переименован.
- **`./groups` теперь директория**: баррель `application/use-cases/index.ts` не менялся, но плоский
  модуль исчез; в `packages/web/eslint/rules/file-name.js` и `packages/web/AGENTS.md` из исключения для
  плоских `.ts` убраны `groups` (остались `history`, `graph`).
- **`nodeLabel` и регулярка `groupInput`**: `groupInput` → `group input`, поэтому карта в отказе
  `groupSelection` повторяет именно эти пять строк, а не `type`.

### Проверки

`packages/web`: `bun run lint` — 0, `bun run typecheck` (svelte-check) — 0, `bun test` — 259 pass
(48 файлов; было 254/41 — `groups.test.ts` распилен), `vite build` — 0. Корневой `bun run typecheck` —
зелено; `bun run test` — contract 276, lib 190, toasts 8, web 259, server 132. В браузере не гоняли:
группы, group/ungroup, перетаскивание и поля инстанса руками — отдельно; поведение не менялось, только
раскладка кода.

## Остаток

- **Этап 4**: `graph.ts` (~488 строк) — следующий заход; `history` — после порта (этап 5).
- **Этап 5**: `EditorRepository`, `in-memory-*`, DI в `main.ts`, A → C (`keepUi` вон, `bind:nodes`/`edges` →
  односторонние пропы); `groupSelection`/`ungroup` перестанут ставить `selected`, `groupSelection`
  получит размеры узлов снаружи вместо `measured`.
- **Этапы 6–7** — presentation/entrypoints, `composition-root.ts`, мелочи.
