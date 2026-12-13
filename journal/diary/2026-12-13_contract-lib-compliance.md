# 2026-12-13 — Контракт и lib: случайность, кодек, валидация графа и спеки

Задача 2 волны B по плану `journal/plans/2026-12-12_contract-lib-compliance.md`, фазы 1–6. Работа шла в
worktree `/home/iwwwanow/Projects/iwwwanow_xtc-toaster-contract-lib` (ветка `refactor/contract-lib-compliance`
от `ceb9042`). Пока сессия шла, в `origin/master` пришёл только docs-коммит `7519bca` — он влит мержем
(`ecdfb76`), без rebase и конфликтов. Ветку не пушили и в master не мержили: по порядку волны B это ветка 2,
её пропускает вперёд `refactor/server-reliability`.

### Сделано

- **tst-03**: `colorNoise(data, options, random)` и `Layer.colorNoise(options, random)` требуют обязательный
  `random: () => number`, дефолта в домене нет. `Math.random` остался только в `LibRenderAdapter` (параметр
  конструктора, по умолчанию `Math.random`) — адаптер передаёт генератор в `layer.colorNoise`. Unit-тесты
  эффектов передают `() => 1` / `() => 0`, визуальные и infrastructure-тесты — `seededRandom(seed)` (LCG
  1664525/1013904223) из `tests/harness.ts`, поэтому контакт-лист фильтров воспроизводим между прогонами.
- **nam-02**: `packages/lib/tests/helpers.ts` → `tests/harness.ts` (содержимое то же плюс `seededRandom`),
  импорты поправлены в трёх тестах.
- **nam-05/bnd-04**: `rawDataToImageFile` пишет `writeFile(path, encodePng(...))`; `imageFileToRawData` при
  `scale = 1` идёт через `decodePixels(await readFile(path))`, при другом масштабе — прежний canvas-путь с
  ресайзом. Golden-хеши не сдвинулись.
- **validateGraph в zod**: `graph.ts` отдаёт только форму — `RawToastGraphSchema` и тип `ToastGraph`; новый
  `contract/src/toast-graph.ts` собирает `ToastGraphSchema = RawToastGraphSchema.superRefine(...)` и
  экспортирует `parseToastGraph` и `graphIssueFromZod(error): GraphIssue | null`. Issue несёт
  `params: { key, params?, nodeId?, group? }`, путь `["nodes", index]` для корневой ноды и `[]` иначе.
  `validateGraph` осталась публичной: `canConnect`, `insertOnLink` и группы зовут её без парса схемы.
  `messages.ts` берёт схему из `toast-graph.ts`, `index.ts` реэкспортирует модуль.
- **Сервер**: в `ws.transport.ts` при неудачном парсе после проверки версии вызывается `graphIssueFromZod` →
  `render-error` с `key`/`params`/`nodeId`; для обычных zod-ошибок остался `error.invalid_graph` с путём и
  `readNodeId`.
- **web**: `FromToastFileUseCase` больше не считает input/output, не ищет дубли и не зовёт `validateGraph`; на
  `ZodError` берёт `graphIssueFromZod` → `ToastFileError(key, params)`, иначе `toast.not_json` /
  `toast.not_toast`. `FlowMapper.toGraph` парсит `RawToastGraphSchema` — только форму.
- **Спеки**: `docs/specs/domain.spec.ts` (181 строка сигнатур с пустыми телами) удалён; `lib.spec.md`
  переписан в решения — границы слоёв, единицы (HSL 0–1; HSV: H в градусах, S/V в процентах), жадные
  операции с заменой буфера, `channel` — не маска, обязательный источник случайности, разделение кодека,
  ограничения canvas (webp, EXIF), дерево Zig/Skia помечено как план. Ссылки обновлены в `README.md`,
  `AGENTS.md`, `packages/lib/domain/index.ts` и двух backlog-заметках.

Коммиты: `e885715` (random), `3774b8a` (harness), `a666050` (кодек), `ba0522c` (схема и правила связей),
`e1295ff` (спеки), `ecdfb76` (мерж master).

### Решения

- **Источник случайности выбирает инфраструктура.** Обязательный параметр без дефолта: дефолт из платформы —
  не инъекция, тест должен выбирать источник сам. Порт `Random` в application отклонён как лишний слой для
  одной функции; вернуться, если появится сид или кэш.
- **Схема вынесена в `toast-graph.ts`.** `validate.ts` импортирует `graph.ts`, поэтому `superRefine` прямо в
  `graph.ts` дал бы цикл. `validateGraph` при этом остаётся отдельной функцией — `canConnect` судит связь на
  каждом движении указателя без парса zod.
- **`FlowMapper.toGraph` парсит только форму.** Полный парс в `$derived` и в persist уронил бы редактор на
  промежуточном состоянии — например, на второй ноде `animation`, которую меню разрешает добавить. Правила
  срабатывают, когда граф покидает редактор: импорт тоста и ws-схема на сервере.
- **Тесты формата переведены на `RawToastGraphSchema.parse`.** Многие проверки шли на частичных графах без
  input/output; полный парс покрыт новым `toast-graph.test.ts` (цикл, дубль id, второй input, `key`/`nodeId`
  в issue и правильный путь).

### Проверка

- `bun run typecheck` — все пакеты 0 ошибок (web: svelte-check 0 ошибок / 0 предупреждений); `bun run lint` —
  web и server чисто.
- `bun run test`: lib 190, contract 284, server 149, web 354, toasts 8 — все pass.
- `grep -R "Math.random" packages/lib/domain` пуст; golden-снапшоты `packages/lib/tests/__snapshots__` не
  менялись.
- `bun run toast-1` — полный бейк degas на новом кодеке (24 кадра, mp4-луп 15.33 с,
  `baked/degas_20261213-131441_degas-076.mp4`, gitignored); `bun run --filter @xtc-toaster/web build` прошёл.
- Независимый ревьюер диффа критичного не нашёл.
- `docker build --target test .` локально не выполнен: таргету нужен BuildKit-секрет `npm_token`, а buildx в
  системе отсутствует — проверка остаётся за CI.

### Подводные камни

- В zod 4 у типизированного union `$ZodIssue` нет поля `params` (оно есть только у raw issue) — при чтении
  нужен каст. Сами `params` через `discriminatedUnion` переживают, это подтверждает серверный тест на `key`.
- После superRefine упали тесты, которые парсили неполные графы ради формата; отсюда разделение raw и полной
  схемы в тестах, а не ослабление правил.
- Тест «тост без групп» держал инстанс группы без определений — после superRefine такой граф невалиден;
  заменён на граф без инстансов.
- Путь worktree периодически отдавал `ENOENT` на `stat`/`chdir`, хотя запись оставалась видна в `readdir`;
  git-состояние не терялось, команды приходилось повторять.

### Остаток

- Мерж волны B в порядке `2 → 3 → 5`: сначала `refactor/server-reliability`, затем
  `refactor/contract-lib-compliance`, потом релиз 1.0.
- `docker build --target test .` в CI после пуша.
- QA спринта/релиза — один раз в конце, не запускался.
- Задача 4 (web) и логгер/health/дедлайн сервера (задача server-reliability) не трогались.
