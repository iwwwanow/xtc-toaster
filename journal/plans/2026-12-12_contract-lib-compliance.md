# Контракт и lib: случайность, кодек, валидация графа и спеки

Ветка — `refactor/contract-lib-compliance`, база — `master` `ceb9042` (задача
`2026-12-12_server-composition-render-port-2.md` влита 13.12), worktree
`/home/iwwwanow/Projects/iwwwanow_xtc-toaster-contract-lib`. `tst-03` меняет публичный API
`Layer.colorNoise`; серверный адаптер `packages/server/src/infrastructure/adapters/lib-render.adapter.ts`
уже в базе и обновляется в этой же ветке. Параллельно идёт `refactor/server-reliability` — мерж после
неё, master вливается в ветку (`git merge`), без rebase.

**Статус (13.12):** закрыта, влита в `master` 13.12 (`8dd7464`, после задачи 2). Дневник —
`journal/diary/2026-12-13_contract-lib-compliance.md`.

## Цель и приёмка

Закрыть `tst-03`, `nam-02` (`helpers.ts`), дубль кодека (`nam-05`/`bnd-04`), `doc-01` по спекам lib
и `2026-11-01_validate-graph-into-zod.md`. В конце:

- в `packages/lib/domain` нет `Math.random`: `colorNoise` и `Layer.colorNoise` принимают
  обязательный `random: () => number`; тесты не патчат глобал; визуальные тесты используют
  фиксированный генератор.
- `packages/lib/tests/helpers.ts` отсутствует; общий код — `tests/harness.ts` (или
  `<name>.helper.ts`), импорты обновлены; `nam-02` больше не нарушается.
- `image-file.ts` не дублирует `image-codec.ts`: `rawDataToImageFile` пишет `encodePng`;
  `imageFileToRawData` при `scale = 1` идёт через `decodePixels`, при другом масштабе — прежний
  canvas-путь. Golden-хеши не меняются.
- `parseToastGraph` возвращает только полностью валидный граф: `ToastGraphSchema` (или
  `toast-graph.ts`) вызывает `validateGraph` через `superRefine`; `nodeId`/`key`/`params`/`group`
  доходят до `render-error` и до `ToastFileError`; ручные проверки в
  `web/.../from-toast-file.use-case.ts` удалены.
- `docs/specs/lib.spec.md` и `docs/specs/domain.spec.ts` не описывают несуществующий код: остаются
  решения («почему»), будущее дерево помечено как план, сигнатуры-пустышки удалены; ссылки в
  `README.md`, `AGENTS.md`, `packages/lib/domain/index.ts` обновлены.
- `bun run typecheck`, `lint`, `test` зелёные; `tests/degas.test.ts` и golden lib не меняются;
  визуальный контакт-лист пересобран.

## Контекст и ограничения

- **Рабочее место — отдельный worktree.** Ветка `refactor/contract-lib-compliance` создаётся в
  изолированном worktree (`opencode.worktree_create` или `git worktree add
  ../iwwwanow_xtc-toaster-contract-lib -b refactor/contract-lib-compliance master`); основной чекаут
  остаётся на `master` для мержа. Свой `bun install` (`NODE_AUTH_TOKEN=$(gh auth token)`, `ssh-add`
  для uiu), свой `.env`/`PORT`/`WEB_PORT`.
- `colorNoise` — `domain/services/effects.ts:23`; `Layer.colorNoise` — `domain/entities/layer.ts:85`.
  Тесты патчат `Math.random` (`effects.test.ts`), визуальные тесты вызывают `colorNoise` без
  источника (`tests/filters.visual.test.ts:137,141`, `tests/infrastructure.test.ts:135`).
- `colorNoise` в дега не используется (`tests/toasts/*`, `toast-1_degas`), поэтому golden-хеши
  дега не сдвинутся; контакт-лист визуальных фильтров изменится (он и так случайный).
- `image-file.ts` и `image-codec.ts` оба используют `canvas`; `rawDataToImageFile` повторяет
  `encodePng`, `imageFileToRawData` при `scale = 1` — `decodePixels`. Слияние меняет путь декода со
  `scale`, поэтому проверка — golden и `tests/infrastructure.test.ts`.
- `validateGraph` (`packages/contract/src/validate.ts`, 267 строк) остаётся отдельной функцией:
  web `canConnect` вызывает её на каждом входе без zod-парса. В схему она вызывается через
  `superRefine`; правила цикла/связей zod декларативно не выражает.
- Циклический импорт: `validate.ts` импортирует `graph.ts`; если `graph.ts` импортирует
  `validate.ts`, получается цикл. Решение — вынести схему с `superRefine` и `parseToastGraph` в
  `packages/contract/src/toast-graph.ts`; `messages.ts` и web берут схему оттуда; `graph.ts` не
  импортирует валидатор.
- `nodeId` в ошибке: `superRefine` кладёт в issue `params: { key, params, nodeId, group }`; ws-хендлер
  достаёт их и отвечает `render-error` с `nodeId`; `FromToastFileUseCase` — `ToastFileError`.
- `TOAST_GRAPH_VERSION` остаётся 1: меняется валидация, не формат.
- Вне области: `RENDER_MAX_LAYERS` клиенту (задача 2), web-компоненты (задача 4), спеки спринтов.

## Решения и обоснования

| Решение | Почему | Отклонённые варианты |
| --- | --- | --- |
| `random` — обязательный параметр, без дефолта | `bnd-03`: параметр с дефолтом из платформы — не инъекция; тест должен выбирать источник | `random = Math.random` — недетерминизм остаётся в домене |
| Источник выбирает `LibRenderAdapter` | `Math.random` — платформа, допустима в `infrastructure`; домен получает функцию | Порт `Random` в `application` — лишний слой для одной функции; но если появится сид/кэш, вернуться |
| `imageFileToRawData` при `scale = 1` — через `decodePixels`, иначе прежний путь | Убирает дубль в частом случае, не меняя алгоритм масштабирования; golden проверяем | Полный merge декода с масштабом — меняет качество/время, отдельный риск |
| `rawDataToImageFile` → `writeFile(path, encodePng(...))` | Один энкодер; файловая обёртка остаётся, но без второй canvas-логики | Оставить дубль до нативного бэка — `nam-05` не закрыт |
| `ToastGraphSchema` с `superRefine` — в `toast-graph.ts` | Разрывает цикл `graph ↔ validate`; `messages.ts` и `parseToastGraph` получают одну точку входа | `superRefine` прямо в `graph.ts` — цикл; парсить граф вручную в каждом потребителе — дубли |
| `validateGraph` остаётся публичной | `canConnect` вызывает её без zod на каждом входе (скорость) | Только `parseToastGraph` — `canConnect` начнёт парсить схему |
| Issue несёт `params` с ключом и `nodeId` | `render-error` подсвечивает ноду; `ZodError` сам по себе даёт только путь | Расширять `ZodError` классом — ломает потребителей схемы |
| Спеки: оставить «почему», убрать код | `doc-01`: документация объясняет решение, а не пересказывает код; сигнатуры гниют | Удалить обе спеки целиком — потеряются решения по единицам и `Math.random` |
| `helpers.ts` → `harness.ts` | `nam-02` разрешает `tests/harness.ts`; сервер уже так называет общий код | `*.helper.ts` — тоже легально, но `harness` уже есть в проекте |

## Фазы

### 1. `tst-03`: источник случайности

- `packages/lib/domain/services/effects.ts` — `colorNoise(data, options, random: () => number)`;
  внутри `random()` вместо `Math.random()`.
- `packages/lib/domain/entities/layer.ts` — `colorNoise(options, random)` пробрасывает.
- `packages/lib/domain/services/effects.test.ts` — вместо `spyOn(Math, "random")` передавать
  `() => 1` / `() => 0`; тест «returns a new buffer» и границы — без глобала.
- `packages/lib/tests/filters.visual.test.ts`, `tests/infrastructure.test.ts` — фиксированный
  генератор (например, линейный конгруэнтный или `() => 0.5`), чтобы контакт-лист был стабилен.
- Сервер: в `LibRenderAdapter` (после задачи 1) поле `random = Math.random` и передача в
  `layer.colorNoise`; если ветка идёт от `master` без адаптера — обновить `run-graph.util.ts`
  отдельным коммитом, который потом снимет задача 1. **Не мержить в master, пока сервер не обновлён**
  — иначе typecheck сервера красный.
- Проверка: `bun test` в lib; `grep -R "Math.random" packages/lib/domain` пуст; golden lib; сервер
  `typecheck` (после адаптера).
- Откат: вернуть `Math.random` и старые тесты; API `Layer.colorNoise` вернуть.

### 2. `helpers.ts` → `harness.ts`

- `git mv packages/lib/tests/helpers.ts packages/lib/tests/harness.ts`; обновить импорты в
  `tests/*.test.ts`.
- Проверка: `bun test` в lib; `rg "tests/helpers"` пуст.
- Откат: обратный `git mv`.

### 3. Кодек: один энкодер, один декодер

- `packages/lib/infrastructure/image-file.ts`: `rawDataToImageFile` → `writeFile(outputPath,
  encodePng(data, dimensions))`; `imageFileToRawData`: при `scale === 1` —
  `readFile(path)` → `decodePixels(bytes)`, иначе прежний `loadImage` + canvas draw.
- `packages/lib/infrastructure/index.ts` — экспорты не меняются.
- `tests/infrastructure.test.ts` — тесты масштаба и файловых обёрток; golden `pipeline.golden` и
  визуальные тесты.
- Проверка: `bun test` в lib; `tests/__snapshots__` не меняются; вручную `bun run toast-1` (если
  ffmpeg есть) или интеграционный тест пайплайна.
- Откат: вернуть тело `image-file.ts`; golden — контрольная точка.

### 4. `validateGraph` → `superRefine`

- `packages/contract/src/toast-graph.ts` — `ToastGraphSchema = RawToastGraphSchema.superRefine(...)`;
  `parseToastGraph`; `graphIssueFromZod(error): GraphIssue | null` (первый issue с `params.key`).
- `toast-graph.ts` импортирует `RawToastGraphSchema`/типы из `graph.ts` и `validateGraph`/`GraphIssue`
  из `validate.ts`; `graph.ts` больше не определяет `ToastGraphSchema`/`parseToastGraph` (или
  оставляет `export type` реэкспортом). `index.ts` экспортирует из `toast-graph`.
- `superRefine`: `const issue = validateGraph(value); if (issue) ctx.addIssue({ code: "custom",
  path: issue.nodeId ? ["nodes", index] : [], params: { key, params, nodeId, group } })`. Для
  inner-ноды группы — путь `groups`/`definition`, если несложно; иначе только `nodeId` в params.
- `packages/contract/src/messages.ts` — `ToastGraphSchema` из `./toast-graph`; тесты сообщений.
- `packages/web/src/application/use-cases/graph/from-toast-file.use-case.ts` — удалить ручные
  `count("input"/"output")`, `duplicate` и вызов `validateGraph`; на `ZodError` брать
  `graphIssueFromZod` → `ToastFileError(issue.key, issue.params)`; иначе `toast.not_toast`.
- `packages/server/src/infrastructure/presentation/transport/ws.transport.ts` — в ветке
  `!parsed.success` искать issue с `params.key` и отвечать `render-error` с `key`/`params`/`nodeId`;
  `readNodeId` остаётся для обычных zod-ошибок.
- Тесты: contract (`parseToastGraph` отклоняет цикл/дубль/лишний input, ключ и nodeId на месте);
  web `from-toast-file`; server ws (invalid graph → `render-error`, `nodeId`).
- Проверка: `typecheck`/`lint`/`test` в contract/web/server; `canConnect` не парсит схему (проверить
  вызовы); ручной импорт битого тоста и кривой связи.
- Откат: вернуть `parseToastGraph` в `graph.ts`, ручные проверки в `fromToastFile`, прежний ws;
  `toast-graph.ts` удалить.

### 5. Спеки lib

- `docs/specs/lib.spec.md`: оставить решения (единицы, `channel` — не маска, `Math.random`,
  границы слоёв), дерево `ffi/`/`lib-native/` пометить «план, не текущее состояние»; текущую
  раскладку не пересказывать.
- `docs/specs/domain.spec.ts`: удалить сигнатуры с пустыми телами; решения-комментарии перенести в
  `lib.spec.md` или `journal/backlog/2026-10-06_lib-tech-debt.md`; ссылки в `README.md`, `AGENTS.md`,
  `packages/lib/domain/index.ts` обновить.
- Проверка: `rg "domain.spec"` — только исторические упоминания; `README`/`AGENTS` не ссылаются на
  удалённое; `bun run lint`/`test` (docs не линтуются, но ссылки проверяем глазами).
- Откат: файлы из `4c6eeee`.

### 6. Финальный гейт

- `bun run typecheck && bun run lint && bun run test`; `docker build --target test .`; golden lib и
  degas; ручной прогон импорта тоста/рендера.
- Откат: по фазам.

## Риски и открытые вопросы

- **API `Layer.colorNoise`.** Сервер и тесты — потребители; мержить только вместе с обновлением
  серверного вызова. Если задача 1 ещё не влита, коммит с `run-graph.util.ts` временный.
- **Декод с масштабом.** Даже «безопасный» путь `scale = 1` может отличаться на граничных
  картинках (округление размеров); проверять golden и `tests/infrastructure.test.ts`.
- **Цикл `graph ↔ validate`.** Если вынести схему не удаётся без ломки публичных типов, допустим
  `superRefine` в `messages.ts` (только ws) + `parseToastGraph` в `toast-graph.ts`; решение
  записать.
- **`nodeId` в `ZodError`.** `params` произвольны; проверить, что `ClientMessageSchema` не теряет их
  при `discriminatedUnion`.
- **Спеки.** Удаление сигнатур может убрать единственное место, где записаны единицы HSL/HSV;
  перенести эти строки, а не удалять.
- **Открытый вопрос:** нужен ли `random` ещё и в `toast-2_signac`/визуальных тестах фиксированный
  сид (сейчас `() => 0.5` даёт плоский шум)? Рекомендация — линейный конгруэнтный генератор в
  `tests/harness.ts`, чтобы картинки были воспроизводимы.
