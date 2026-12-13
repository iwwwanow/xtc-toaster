# 2026-12-04 — веб-слои, этап 5: переход A → C

Продолжение `2026-12-03_web-layers-stage-5-ports.md` по плану `journal/backlog/2026-11-30_web-architecture.md`
(«Особо важный пункт: этап 5, переход A → C»). Переход закрыт двумя коммитами: `93100a6` — модель и
односторонние пропы, `0e80455` — жесты юс-кейсами; документация — `da68536` (этот дневник, план,
`packages/web/AGENTS.md`, `journal/planning.md`). Не запушено.

## Сделано

- `FlowNode` — `{ id, type, position, data }`, `FlowEdge` без `selected`; `deletable` из `toFlow` и
  `group-selection` убран — его считает представление.
- `presentation/state/flow-view.util.ts` — `FlowView`: уровень (модель + карта выделения) → узлы и связи
  xyflow; `deletable` из `isFixed`, `selected` из карты. Тест — `flow-view.util.test.ts`.
- store: односторонние `flowNodes` / `flowEdges`; выделение — `Map<уровень | null, { nodes, edges }>`,
  единственный писатель — `onselectionchange`; карта живёт через undo / redo и переключение уровня,
  чистится при import / clear, удалении группы и узлов.
- `group-selection` принимает размеры узлов аргументом (их берёт `SelectionToolbar` из
  `useSvelteFlow().getInternalNode`), `ungroup` отдаёт `restored` — store выделяет вернувшиеся узлы.
- Жесты — юс-кейсы поверх `EditorRepository`: `move-nodes`, `delete-nodes`, `unlink`, `connect-link`
  (новый провод и перенос конца — одна запись: занятый таргет, первый ключ трека, значение / фактор и
  само ребро; id ребра задаёт `linkId`). У каждого свой тест с фейком порта.
- `editor.component.svelte`: `nodes={session.flowNodes}` / `edges={session.flowEdges}`, `onselectionchange`,
  `onnodedragstop` → `moveNodes`, `ondelete` → `remove`, `onconnect` / `onreconnect` → `connectLink`,
  пустота на `onreconnectend` → `unlink`. `onbeforeconnect` / `onbeforereconnect` только проверяют.
- `keepUi` удалён, `setFlow` больше не переносит ui-поля — только чистит выделение и держит вид при undo.

## Решения

- **Разбиение на коммиты.** Первый коммит уже содержал минимальные записи (`moveNodes`, `remove`,
  `unlink`, `connect` в store): без них приложение между коммитами теряло бы жест при первой же записи в
  репозиторий. Второй коммит переносит те же записи в юс-кейсы поверх порта — так разбиение остаётся
  «сначала модель и пропы, потом правила жестов».
- **Один объект узла, пока узел тот же.** `adoptUserNodes` узнаёт узел по идентичности объекта; новый
  объект — узел перемеряется (`measured` сбрасывается, `visibility: hidden` до `ResizeObserver`). Поэтому
  `FlowView` кэширует объект по узлу и меняет его только при смене модели или `selected` — клик по
  выделению перестраивает один узел, а не весь уровень.
- **Выделение — состояние store, а не агрегата.** Ключ — `(уровень, nodeId)`: одинаковые id в разных
  определениях групп валидны. `select` сравнивает наборы id, чтобы `onselectionchange` → проп → тот же
  `selectedNodes` не крутил цикл.
- **`measured` не храним.** `arrange` и геометрия под курсором и раньше читали `getInternalNode`; размеры
  для рамки новой группы теперь тоже приходят из xyflow.
- **`connect-link` — одна запись.** Сидирование читается по связям после снятия занятого таргета (как было:
  `freeTarget` → `seedTrack` / `seedValue` → ребро), но применяется вместе с новой связью.
- Стрелки клавиатуры не трогали: позиции живут в копии xyflow и теряются при следующей записи —
  `TODO(владелец)` в `editor.component.svelte`, разбор отдельным заходом (решено 30.11).

## Подводные камни

- **Запись пропа на dragstart не откатывает жест.** Выделение на mousedown меняет карту → `flowNodes`
  пересобирается; позиции в этот момент ещё до-жестовые, поэтому откат незаметен. Во время жеста в
  репозиторий ничего не пишется (кроме Alt+drag на старте — копии встают на те же позиции).
- **Клик по невыделенному узлу при drag.** Проверено в браузере: жест продолжается, узел едет на новое
  место, в репозиторий уходит финальная позиция.
- **xyflow пишет `selected` / `measured` в свою копию пропа** (`addSelectedNodes`, `updateNodeInternals`) —
  наружу это не уходит, следующая запись store заменяет копию.
- **CDP `Input.dispatchMouseEvent` не двигает d3-drag** (события есть, движения нет), а синтетические
  `MouseEvent` / `PointerEvent` из страницы с `view: window` — двигают. Проверка жестов шла вторым
  способом; `EdgeReconnectAnchor` слушает `pointerdown`, `Handle` — `mousedown`.
- **Undo после удаления** возвращает узлы, но не выделение — так и решено было 30.11.

## Проверки

`packages/web`: `lint` — 0, `svelte-check` — 0, `bun test` — 288 pass (66 файлов), `vite build` — 0.
Корень: `typecheck` зелёный, `bun test` — contract 276, lib 190, toasts 8, web 288, server 132.

Браузер (headless chromium, dev-сервер, события из страницы): рендер графа; drag и Alt+drag (копия
остаётся с прежними связями, перетаскиваемый узел едет и теряет вход); выделение и toolbar; group → open →
back → ungroup (выделение переживает переход между уровнями, вернувшиеся узлы выделены); Delete с
`keepChain` (A → node → B → A → B) и undo; connect с заменой занятого таргета; reconnect на другой вход;
unlink перетаскиванием конца в пустоту.

## Остаток

- `history` поверх `HistoryRepository` + `in-memory-history.repository.ts` (низкая сложность, не зависит
  от store).
- DI в `entrypoints/main.ts` и юс-кейсы поверх портов: `save-editor`, `load-editor`, `upload-image`,
  `render-frame`, `download-file`, `export-toast`.
- `session` всё ещё глобальный, компоненты импортируют его напрямую — этап 6 (пропсы + `editor.context.ts`).
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
