# Сервер: composition, входы, домен и рендер за порт

Заменяет `journal/plans/2026-12-12_server-composition-render-port.md`: направление и решения того плана
сохраняются, здесь исправлены устаревшие факты и добавлен цикл очистки в воркере. Ветка —
`refactor/server-composition`, база — `master` (текущий HEAD).

**Статус (13.12):** сделано и влито в `master` (`bb2f349`, merge `--no-ff` ветки `refactor/server-composition`,
4 коммита `fa591de`, `3aa005f`, `038bc66`, `20a2fe3`). Гейты (typecheck / lint / test), golden-хеши degas и
`docker build --target test` зелёные; `/healthz` 200 и ws-рендер png/gif проверены вручную, ревью без
замечаний. Дневник — `journal/diary/2026-12-12_server-composition-and-cleanup-worker.md`.

## Цель и приёмка

Закрыть отступления `packages/server` от профиля `service` — `arch-bnd-03`, `arch-bnd-05`,
`arch-bnd-08` — и убрать цикл очистки из входа. В конце:

- `src/composition/` содержит `infrastructure.module.ts`, `application.module.ts`,
  `presentation.module.ts`, `root.module.ts` и `index.ts`; `src/entrypoints/main.ts` — вход главного
  процесса, `src/index.ts` удалён; `package.json` (`dev`, `start`), `Dockerfile:62` и
  `docker-compose.yml:33` указывают на `entrypoints/main.ts`.
- `src/domain/` содержит `graph-error.ts`, `image.ts` (`Pixels`, `ImageSize`), `render-plan.ts`,
  `render-ops.ts`, `render-engine.ts` и баррель; `application` не импортирует `@xtc-toaster/lib`
  ни в каком виде (`grep -R "@xtc-toaster/lib" packages/server/src/application` пуст).
- `RenderUseCase` — класс в `application/use-cases`, зависимости `renderer`, `loadImage`, `maxLayers`
  приходят конструктором; `execute(graph)` возвращает пиксели.
- `RenderOps` реализован `src/infrastructure/adapters/lib-render.adapter.ts`; других импортов
  `@xtc-toaster/lib/domain` в `src/` нет, кроме этого адаптера.
- Цикл очистки — `infrastructure/workers/cleanup.worker.ts`, запуск — из
  `entrypoints/cleanup.entrypoint.ts`; в `entrypoints/main.ts` нет `setInterval`. Воркер очистки не
  загружает `canvas`/ffmpeg.
- `tests/harness.ts` собирает сервер теми же модулями через `composeApp(testConfig)` и получает
  хендл сервера для закрытия.
- `tests/degas.test.ts` даёт прежние golden-хеши; `bun run typecheck`, `lint`, `test` зелёные,
  `docker build --target test .` зелёный.
- `packages/server/AGENTS.md`: сняты `bnd-03`, `bnd-05`, `bnd-08`; остаются `rel-02`/`rel-03`/`rel-08`;
  записи `nam-04` нет — в плейбуке 1.10.0 алиасы `server/*` и есть правило, а не отступление.
- Корневой `AGENTS.md`: server-абзац описывает домен, порт, composition и воркеры, а не
  `application/shared/run-graph.util.ts`.

## Контекст и ограничения

- Репозиторий `~/Projects/iwwwanow_xtc-toaster`, ветка `master` (текущий HEAD), дерево чистое, запушено.
  Плейбук **v1.10.0**, `@iwwwanow/eslint-config` **1.10.0** в web и server.
- **Рабочее место — отдельный worktree.** Ветка `refactor/server-composition` создаётся в изолированном
  worktree (`opencode.worktree_create` или `git worktree add ../iwwwanow_xtc-toaster-server-composition
  -b refactor/server-composition master`); основной чекаут остаётся на `master` для мержа. В worktree
  свой `bun install` (`NODE_AUTH_TOKEN=$(gh auth token)`, `ssh-add` для uiu), свой `.env` и свои
  `PORT`/`WEB_PORT`, иначе параллельные dev-серверы конфликтуют; `docs/plans` приходят из `master`.
- Незакоммиченный WIP 12.12 уже в `4c6eeee`: `lib` публикует `./domain` и `./infrastructure`,
  `src/config.ts` + `config.test.ts`, `RenderUseCase` удалён, png кодирует `render.worker.ts`,
  `runGraph` требует `maxLayers`, harness берёт умолчания из `loadConfig({})`.
- `src/index.ts` — 70 строк, держит сборку, `mkdir`, таймер очистки и логи; он не принадлежит ни
  одному элементу линтера, поэтому `bnd-05`/`bnd-08` держатся только ревью, пока нет
  `composition/` и `entrypoints/`.
- Внешние точки входа: `packages/server/package.json:7-8`, `Dockerfile:62`,
  `docker-compose.yml:33`.
- Линтер 1.10.0: `aliases: ["server/*"]`, `deepImports: ["@xtc-toaster/lib/domain",
  "@xtc-toaster/lib/infrastructure"]`, `applicationPackages` сейчас включает lib/domain;
  `workers → adapters` и `workers → composition` запрещены; `entrypoints → composition` разрешён;
  `domain` с type-импортом из `contract` проходит (проверено временным файлом).
- Локальный блок `no-restricted-imports` в `packages/server/eslint.config.js` существует только как
  обход бага `applicationPackages` с подпутями workspace-пакетов
  (`journal/backlog/2026-12-12_applicationpackages-workspace-subpaths.md`). Весь блок удаляется, когда
  `application` перестаёт импортировать lib; баг чинится отдельно в `@iwwwanow/eslint-config`.
- **Критично:** в проекте нельзя два воркера с загруженным `canvas` — Bun падает с NAPI fatal
  (корневой `AGENTS.md`, раздел про сервер). Render-воркер загружает canvas; cleanup-воркер не должен
  его загружать даже через импорт барреля.
- `rel-02`/`rel-03`/`rel-08` (логгер, обработчики падений, heartbeat) — отдельная задача
  `2026-12-12_server-reliability.md`; здесь только точки, куда она встанет.

## Решения и обоснования

| Решение | Почему | Отклонённые варианты |
| --- | --- | --- |
| Движок (`planGraph`, `renderPixels`) — в `server/domain/`, lib за портом `RenderOps` | Проверки графа, лимит слоёв и порядок строк — инварианты модели; тестируются фейковым портом без canvas и фикстуры. `uc-04`: порт принадлежит вызывающему — движку домена | Один порт `Render` с `runGraph` целиком — алгоритм уезжает в infrastructure, тесты без пикселей теряются. Движок в `application` тоже возможен и lib не импортирует (довод старого плана об обратном неверен), но тогда инварианты графа живут в сценарии — выбран домен |
| `RenderUseCase({ renderer, loadImage, maxLayers })`, `execute(graph)` | `uc-02`: порт и настройка — зависимости, а не аргументы вызова; тест подменяет всё тремя фейками. Заодно из `RenderRequest` уходит `uploadsDir`, который старый пункт `2026-11-02_server-layers-open-points.md` просил убрать | `execute(graph, loadImage, maxLayers)` — порт приходит аргументом, подмена беднее |
| `GraphError` — `domain/graph-error.ts` | Файл без скоупа легален только в `domain` (`nam-01`), ошибка адресует узел графа и пересекает ws ключом. В `lib` — переворачивает зависимость; в `contract` — домен не может импортировать значение | Оставить в `application/shared` — юс-кейсы тянут ошибку через баррель помощников |
| `encodePng` остаётся в render-воркере (`lib/infrastructure`) | Кодек — I/O; `application` читает только пиксели. `RenderUseCase` возвращает `{data, width, height}`, png делает воркер | Кодирование за `RenderOps` — `application` начинает выбирать кодек |
| Render-воркер: цикл в `render.worker.ts`, вход `entrypoints/render.entrypoint.ts`, URL выбирает `render-queue.worker.ts` | `workers` не могут импортировать `adapters`/`composition`; вход только вызывает `startRenderWorker(buildRenderWorker())` | Цикл в `entrypoints/` — логика во входе; отключение границ |
| Cleanup — воркер (`cleanup.worker.ts` + `cleanup.entrypoint.ts`), решение владельца | Периодический обход диска не должен занимать главный поток; роль `workers` — фоновые циклы (`bnd-06`), `entrypoints` — только бутстрап (`bnd-08`) | `setInterval` в `main.ts` — проще, но владелец выбрал воркер |
| Cleanup-воркер получает **узкие** контракты `UploadsCleanup` / `AnimationsCleanup` и codec-free реализации | Иначе импорт `FsUploadsRepository`/`FsAnimationsRepository` тянет `@xtc-toaster/lib/infrastructure` (canvas, ffmpeg) в второй воркер. Use case использует только `list`/`remove` и `listLeftovers`/`removeFrames` | Импортировать полные репозитории и надеяться, что canvas не инициализируется, — риск NAPI-крэша |
| `src/index.ts` удаляется, вход — `entrypoints/main.ts` | `bnd-08`; второй вход запрещён | Оставить `index.ts` ре-экспортом |
| `buildPresentation().start()` возвращает `{ server, url }` | Тестам нужен порт и закрытие; harness не дублирует сборку | Харнесс собирает `createBunServer` сам — уже расходится с продом |
| Весь локальный `no-restricted-imports` override удаляется | После ухода lib из `application` он дублирует относительные паттерны общего конфига | Оставить только группу lib — мёртвый блок |
| `nam-04` не записывается отступлением | В 1.10.0 алиасы `server/*` — правило service; запись «отступление» была бы ложной | Записать с условием снятия — противоречит плейбуку |
| `rel-02`/`rel-03`/`rel-08` — отдельная задача | Смешивание меняет наблюдаемость и поведение; откат фаз перестаёт быть атомарным | Втянуть в этот план |

## Фазы

### 1. Composition и вход главного процесса

- `src/composition/infrastructure.module.ts` — `buildInfrastructure(config)`: `FsUploadsRepository`,
  `FsAnimationsRepository`, `LibImageInfoAdapter`, `LibAnimationAssemblyAdapter`,
  `SystemClockAdapter`, очередь рендера (`render` из `workers`), запуск cleanup-воркера
  (`startCleanupProcess`) и `stop`.
- `src/composition/application.module.ts` — `buildApplication(infra, config)`:
  `CleanupUploadsUseCase`, `SaveUploadUseCase`, `ExportAnimationUseCase`, `FindAnimationUseCase`.
- `src/composition/presentation.module.ts` — `buildPresentation(infra, application, config)`:
  `start()` → `createBunServer(...)` (возвращает `{ server, url }`), `stop()` → закрыть сервер и
  cleanup-воркер.
- `src/composition/root.module.ts` — `composeApp(config)` в порядке infra → application →
  presentation; `src/composition/index.ts` — баррель.
- `src/entrypoints/main.ts` — `loadConfig(process.env)` → `mkdir(config.uploadsDir)` → `composeApp` →
  `presentation.start()` → `infra.cleanup.start()`; лог `server listening on ${url}`. Таймер очистки
  сюда не возвращается.
- `src/index.ts` удалить; обновить `packages/server/package.json` (`dev`, `start`), `Dockerfile:62`,
  `docker-compose.yml:33`.
- `packages/server/tests/harness.ts` — `composeApp(testConfig)` + `presentation.start()`, вернуть
  `{ url, close }`; тестовые настройки — `loadConfig({})` + переопределения каталога/порта/лимитов.
- `packages/server/AGENTS.md` — снять `bnd-05`, `bnd-08`; `rel-01` там уже нет.
- Проверка: `bun run --filter @xtc-toaster/server typecheck`, `lint`, `bun test`; `bun run server:dev`
  поднимается, `/healthz` 200, ws-рендер проходит; `docker build --target test .`.
- Откат: вернуть `src/index.ts` и три внешние точки входа, удалить `composition/` и `entrypoints/`,
  вернуть прежний harness.

### 2. Домен, порты и рендер-воркер

- `src/domain/graph-error.ts` — перенос класса из `run-graph.util.ts`.
- Обновить импорты `GraphError` после переноса: `application/use-cases/export-animation.use-case.ts`
  и его тест, `infrastructure/presentation/transport/ws.transport.ts`,
  `infrastructure/workers/render-queue.worker.ts`, `render.worker.ts` — из `server/domain`, не из
  `application/shared` и не из барреля `application`. Внутри `application` — алиас `server/domain`
  (межслойный относительный путь запрещён).
- `src/domain/image.ts` — `Pixels` (`Uint8ClampedArray`), `ImageSize`; без lib.
- `src/domain/render-plan.ts` — `planGraph(expanded, maxLayers)`: ancestry, скрытые строки, `pulls`,
  лимит слоёв; `RenderPlan`; бросает `GraphError`.
- `src/domain/render-ops.ts` — `RenderOps`: `apply(node, pixels, size)` и `compose(rows, size)`;
  `PixelNode`, `RenderRow`; комментарий «`apply` мутирует и возвращает тот же буфер».
- `src/domain/render-engine.ts` — `renderPixels(plan, input, ops)`: копия буфера на fan-out, накопление
  `opacity`, строки снизу вверх, финальный выход через `compose` с одной строкой, обёртка ошибок lib
  в `GraphError("error.render_failed", { nodeId })`.
- `src/domain/index.ts` — баррель.
- `src/application/ports/load-image.port.ts` — `LoadImage`; `ports/index.ts` — экспорт.
- `src/application/use-cases/render.use-case.ts` — `RenderUseCase({ renderer, loadImage, maxLayers })`,
  `execute(graph)`: `validateGraph` → `expandGroups` → `planGraph` → `loadImage` (`error.no_image` /
  `error.image_not_found`) → `renderPixels`; `use-cases/index.ts` — экспорт.
- `src/infrastructure/adapters/lib-render.adapter.ts` — `RenderOps` на `@xtc-toaster/lib/domain`:
  switch «тип узла → метод `Layer`», переводы единиц (mm→px, %→px, deg→shear, hex→`Color`, `Channel`),
  `Composition` для `compose`, `layer.opacity` для строк.
- `src/infrastructure/workers/render.worker.ts` — `startRenderWorker({ renderer, loadImage, maxLayers })`:
  `self.onmessage`, `RenderUseCase`, png через `lib/infrastructure`, `loadUpload`, `outPath`/base64,
  `GraphError` из домена.
- `src/infrastructure/workers/render-queue.worker.ts` — `RenderRequest` (`graph`, `outPath?`) и
  `RenderReply` объявляются здесь; `render.worker.ts` берёт их `import type`; URL →
  `../../entrypoints/render.entrypoint.ts`; `GraphError` — из `server/domain`, не из `application`.
- `src/composition/render.module.ts` — `buildRenderWorker(config)` = `{ renderer: new LibRenderAdapter(),
  loadImage: (id) => loadUpload(config.uploadsDir, id), maxLayers: config.renderMaxLayers }`.
- `src/entrypoints/render.entrypoint.ts` — `startRenderWorker(buildRenderWorker(loadConfig(process.env)))`.
  Вход импортирует `composition` (`bnd-08` это разрешает); конфиг читается в потоке воркера тем же
  `loadConfig` — `uploadsDir` и `renderMaxLayers` приходят один раз, а не в каждом `RenderRequest`.
- Удалить `src/application/shared/run-graph.util.ts`, `run-graph.util.test.ts`,
  `application/shared/index.ts` и `export * from "./shared"` из `application/index.ts`.
- `packages/server/eslint.config.js` — `applicationPackages: ["@xtc-toaster/contract"]`; удалить
  **весь** блок `no-restricted-imports`; `deepImports` не трогать.
- `packages/server/AGENTS.md` — снять `bnd-03`; корневой `AGENTS.md` — обновить server-абзац.
- Проверка: `grep -R "@xtc-toaster/lib" packages/server/src/application` пуст; `typecheck`/`lint`/
  `test` зелёные; `tests/degas.test.ts` — прежние хеши; вручную png и gif через UI
  (`localhost:5173`, `?toast=` из `tests/toasts/`); `docker build --target test .`; собрать runtime
  образ и проверить `/healthz` (поменялся `CMD`).
- Откат: вернуть `run-graph.util.ts` и его вызов в воркере, удалить `domain/` (новые файлы), порт,
  адаптер, `render.module.ts`, `render.entrypoint.ts`; вернуть URL очереди, `applicationPackages` и
  блок правила; вернуть `bnd-03` в `AGENTS.md`; вернуть абзац корневого `AGENTS.md`.

### 3. Цикл очистки в воркере

- Разделить контракты в `src/application/repositories/`:
  `UploadsCleanup = Pick<UploadsRepository, "list" | "remove">`,
  `AnimationsCleanup = Pick<AnimationsRepository, "listLeftovers" | "removeFrames">`;
  `CleanupUploadsUseCase` принимает узкие типы.
- Бывшие `FsUploadsRepository`/`FsAnimationsRepository` разделить:
  - `infrastructure/repositories/uploads-files.repository.ts` — `listFiles`, `remove`, `list`;
    **без** импорта lib;
  - `infrastructure/repositories/animations-files.repository.ts` — `listLeftovers`, `removeFrames`;
    **без** импорта lib;
  - полные репозитории композируют эти классы и добавляют `save`/`load` (кодек) и
    `createJob`/`framePath`/`find` (lib).
  Причина — второй воркер не должен загружать `canvas`/ffmpeg даже через баррель.
- `src/infrastructure/workers/cleanup.worker.ts` — `startCleanupWorker({ cleanup, intervalMs, log })`:
  первый прогон сразу, затем `setInterval`; возвращает `{ stop }`; ошибка прогона логируется и не
  останавливает цикл.
- `src/entrypoints/cleanup.entrypoint.ts` — `loadConfig(process.env)` →
  `startCleanupWorker(buildCleanup(config), config.cleanupIntervalMs, console)`.
  `buildCleanup` в `composition`: `FsUploadsFiles`, `FsAnimationsFiles`, `SystemClockAdapter`,
  `CleanupUploadsUseCase`.
- `composition/infrastructure.module.ts` — `startCleanupProcess()`: `new Worker(new URL(
  "../entrypoints/cleanup.entrypoint.ts", import.meta.url))`, `unref()`, слушатели `error`/`close`;
  `stop()` — `terminate()`. Главный процесс не создаёт `setInterval`.
- Для тестов: `cleanupIntervalMs: 0` или отдельный флаг не запускает воркер в harness; проверить
  закрытие процесса (`unref`).
- Проверка: dev-стек, cleanup-воркер пишет счётчики; одновременно отрендерить дега (canvas в
  render-воркере) — процесса не падает; `bun run server:dev` без воркера не висит; unit-тесты
  узких контрактов/фабрик; `bun test`.
- Откат: вернуть общий `CleanupUploadsUseCase` на полные репозитории, удалить `cleanup.worker.ts`,
  `cleanup.entrypoint.ts` и `startCleanupProcess`, вернуть `setInterval` в `main.ts` (или в
  `infrastructure.module`) — но только как временный откат, решение владельца — воркер.

### 4. Тесты и финальный гейт

- `src/domain/render-plan.test.ts` — ancestry, лимит, скрытые/несвязанные строки, без пикселей.
- `src/domain/render-engine.test.ts` — фейковый `RenderOps`: fan-out копирует буфер, порядок строк,
  накопление `opacity`, финальный выход, `error.render_failed` с `nodeId`.
- `src/application/use-cases/render.use-case.test.ts` — ошибки `validateGraph`, `error.no_image` /
  `error.image_not_found`, порядок шагов; фейковый `RenderOps`.
- `src/infrastructure/adapters/lib-render.adapter.test.ts` — единицы и геометрия на синтетической
  картинке (2×2, 101×201), бленд-режимы; фикстура `lib/tests/fixtures/poppies.jpg` для хешей.
- `tests/degas.test.ts` — хеши не меняются; `tests/harness.ts` — на composition.
- Удалить `run-graph.util.test.ts` (кейсы распределены).
- Проверка: корневой `bun run typecheck && bun run lint && bun run test`; `docker build --target test .`;
  ручной прогон png/gif; хеши degas.
- Откат: тесты лежат рядом с кодом и уходят с откатом соответствующей фазы; старый тест возвращается
  из чекпойнта `4c6eeee`.

## Риски и открытые вопросы

- **Canvas во втором воркере.** Если cleanup-воркер импортирует полный репозиторий, `canvas`
  загрузится и Bun упадёт. Проверять именно одновременный рендер и очистку в dev; codec-free
  репозитории — обязательны, а не оптимизация.
- **`apply` мутирует буфер.** Движок обязан копировать на fan-out; иначе `fill`/`tint` молча делят
  буфер. Тест `render-engine` и комментарий в порту.
- **`compose` и `opacity`.** Порядок строк и накопленная прозрачность меняют golden-хеш дега;
  проверять только им.
- **`RenderUseCase` возвращает пиксели, png — воркер.** Если понадобится png в `application` — это
  смена контракта, а не деталь фазы.
- **URL воркера** (`render.entrypoint.ts`, `cleanup.entrypoint.ts`) должен резолвиться в
  `bun --watch`, в `docker compose` и в собранном образе (Dockerfile копирует `packages/server`
  целиком). Проверить вручную.
- **Конфиг в cleanup-воркере.** Он читает `process.env` второй раз, но тем же `loadConfig`; если
  владелец хочет «один раз на процесс», передавать настройки первым сообщением. Сейчас выбран
  самостоятельный вход — проще и без протокола.
- **`nam-04`.** Отступление не пишем; если ревьюер потребует запись, сначала обновить плейбук, а не
  `AGENTS.md`.
- **`applicationPackages` для подпутей** остаётся багом конфига; после этого плана `application`
  чист, но правило `arch-bnd-03` в service всё ещё держится ревью. Отдельная задача —
  `2026-12-12_eslint-config-subpaths-and-playbook.md`.
