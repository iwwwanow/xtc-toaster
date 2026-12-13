# Сервер: composition, входы и рендер за порт

## Цель и приёмка

Закрыть оставшиеся отступления `packages/server` от профиля `service` (`arch-bnd-03`, `arch-bnd-05`,
`arch-bnd-08`, `arch-rel-01`): сборка переезжает в `composition/`, вход — в `entrypoints/`, домен
сервера получает `GraphError` и планировщик графа, пиксельная библиотека `lib` уходит за порт
`RenderOps`, `application` импортирует только `@xtc-toaster/contract`.

Проверяемые критерии:

- `src/composition/` содержит модули `infrastructure.module.ts`, `application.module.ts`,
  `presentation.module.ts`, `root.module.ts` и баррель; `src/entrypoints/main.ts` — единственный вход
  главного процесса; `src/index.ts` удалён; `packages/server/package.json` (`dev`, `start`),
  `Dockerfile` (CMD) и `docker-compose.yml` (command) указывают на `entrypoints/main.ts`.
- `application` не импортирует `@xtc-toaster/lib` никак: `applicationPackages: ["@xtc-toaster/contract"]`,
  отдельный запрет `@xtc-toaster/lib/*` снят, `grep -R "@xtc-toaster/lib" packages/server/src/application`
  пуст.
- `src/domain/` содержит `graph-error.ts`, `image.ts` (`Pixels`/`ImageSize`), `render-plan.ts`,
  `render-ops.ts`, `render-engine.ts`; домен берёт из `contract` только `import type` (проверено:
  временный файл в `src/domain/` с type-импортом `ErrorKey` проходит lint без ошибок границ).
- `RenderOps` реализован `src/infrastructure/adapters/lib-render.adapter.ts`; других импортов
  `@xtc-toaster/lib/domain` в `src/` нет, кроме этого адаптера.
- `application/shared/run-graph.util.ts` и `run-graph.util.test.ts` удалены; `tests/degas.test.ts`
  даёт те же golden-хеши, что и до рефакторинга.
- `bun run --filter @xtc-toaster/server typecheck`, `lint`, `bun test` — зелёные; корневой
  `bun run typecheck && bun run lint && bun run test` — зелёный.
- `packages/server/AGENTS.md`: сняты `bnd-03`, `bnd-05`, `bnd-08`, `rel-01`; добавлено `nam-04`
  (алиасы `server/*`); остаются `rel-02`/`rel-03`/`rel-08`.
- Корневой `AGENTS.md`: server-абзац описывает новое дерево (домен, порт, composition), а не
  `application/shared/run-graph.util.ts`.

## Контекст и ограничения

- Репозиторий: `~/Projects/iwwwanow_xtc-toaster`, ветка `refactor/web-cleanup`, HEAD `e8169be`.
  Плейбук v1.10.0; `@iwwwanow/eslint-config` 1.10.0 (алиасы, `deepImports`).
- **В рабочем дереве незакоммиченный рефакторинг — 76 файлов**, уже зелёный. Он уже сделал часть
  работы: `lib` публикует два слоя (`./domain`, `./infrastructure`, корневого `main.ts` нет);
  сервер получил `src/config.ts` + `src/config.test.ts` (`loadConfig`); `RenderUseCase` удалён,
  `runGraph` вызывает воркер, png кодирует `render.worker.ts` через `lib/infrastructure`;
  `runGraph` требует `maxLayers` явно; `tests/harness.ts` берёт умолчания из `loadConfig({})`;
  `eslint.config.js` — `aliases: ["server/*"]`, `deepImports: ["@xtc-toaster/lib/domain",
  "@xtc-toaster/lib/infrastructure"]`, `applicationPackages: ["@xtc-toaster/lib/domain",
  "@xtc-toaster/contract"]` и запрет `@xtc-toaster/lib/*` кроме `/domain` для `application`.
- Базовая линия 12.12 на этом дереве: `tsc` — 0 ошибок, `eslint` — 0, `bun test` — 150 pass.
- Согласованное направление записано в `journal/backlog/2026-12-12_server-domain-graph-error.md`:
  `GraphError` и проверки графа → `domain/`, lib (рендер) и png → за порт, `application` — на
  контрактах. Аудит — `journal/backlog/2026-12-12_architecture-audit.md` (версия плейбука одна на
  репозиторий). `tst-03` (`Math.random` в lib) — вне области: `journal/backlog/2026-12-12_color-noise-random-port.md`.
- `packages/server/AGENTS.md` сейчас: `bnd-03`, `bnd-05`/`bnd-08`, `rel-01`, `rel-02`/`rel-03`/`rel-08`.
  `rel-01` фактически закрыт `config.ts` (запись устарела), `nam-04` в файле отсутствует, хотя аудит
  его фиксирует.
- Внешние точки входа сервера, которые задевает переезд: `packages/server/package.json`
  (`dev: bun --watch src/index.ts`, `start: bun src/index.ts`), `Dockerfile:62`
  (`CMD ["bun", "packages/server/src/index.ts"]`), `docker-compose.yml:33`
  (`command: bun --watch packages/server/src/index.ts`).
- Границы 1.10.0 (проверено): `workers → adapters` и `workers → composition` запрещены;
  `entrypoints → composition/infrastructure/application` разрешены; `entrypoints` может брать
  внешние пакеты. `domain` type-импорт из `contract` проходит lint.
- `deepImports` разрешает `application` только `@xtc-toaster/lib/domain`; на `lib/infrastructure`
  (`encodePng`) в `application` стоит явный запрет — кодирование остаётся в воркере.
- `application` не должна ходить в `infrastructure` (границы), поэтому `loadUpload` подставляется
  воркером как и сейчас, через порт `LoadImage`.

## Решения и обоснования

| Решение | Почему | Отклонённые варианты |
| --- | --- | --- |
| Движок оценки графа — в `server/domain/`, lib — за портом `RenderOps` (`apply`/`compose`) | Алгоритм (fan-out с копией буфера, порядок строк, лимит слоёв, накопление opacity) — чистая логика над графом; тестируется фейковым портом без `canvas` и без фикстуры. lib остаётся в одном адаптере | Весь `runGraph` за одним портом `Render`: алгоритм уезжает в infrastructure, тесты без пикселей теряются; два описания одной операции |
| `RenderOps` объявлен в `domain`, реализован `infrastructure/adapters/lib-render.adapter.ts` | `arch-uc-04`: порт принадлежит вызывающему, вызывающий — движок домена. Домен использует порт сам | Порт в `application` с движком в `application` — `application` снова импортирует lib, долг не снят |
| `encodePng` остаётся в воркере (`lib/infrastructure`) | Кодек — I/O-адаптер; по корневому `AGENTS.md` `application` читает только пиксели, png кодирует infrastructure | Кодирование за `RenderOps` — `application` начинает выбирать кодек и таскать `Buffer` |
| `GraphError` — `domain/graph-error.ts` | Файл без скоупа легален только в `domain` (`arch-nam-01`); ошибка адресует узел графа и пересекает ws-границу ключом | В `lib` — переворачивает зависимость и тащит ws-ключи в пиксельную библиотеку; в `contract` — домен не может импортировать значение (`arch-bnd-03`) |
| Рендер-поток: цикл остаётся в `infrastructure/workers/render.worker.ts`, `entrypoints/render.entrypoint.ts` — только бутстрап, адаптер выбирает `composition/render.module.ts` | `workers` не могут импортировать `adapters`/`composition`; `bnd-08` разрешает входу только вызовы | Перенос цикла в `entrypoints/` — логика в входе; отключение правила границ — правка общего конфига |
| `src/index.ts` удаляется, вход — `entrypoints/main.ts` | Профиль `service`, `arch-bnd-08` | Оставить `src/index.ts` ре-экспортом — второй вход |
| `RenderUseCase` возвращается в `application` с зависимостью `RenderOps` | `arch-uc-01`: сценарий — класс с одним `execute`; со сборкой графа и портом у него появляется работа (validate → expand → plan → load → render) | Оставить `runGraph` функцией в `application` — функция-юс-кейс и импорт lib |
| `nam-04` (алиасы `server/*`) — отступление с датой и условием снятия | Аудит 12.12 его фиксирует, профиль `service` говорит «алиасов нет», конфиг 1.10.0 их поддерживает | Вернуть относительные пути — уже принято обратное, шумнее |
| `rel-02`/`rel-03`/`rel-08` — не в этой серии | Логгер с redaction, обработчики падений и `/healthz` меняют наблюдаемость и поведение, а не границы; отдельная задача | Смешать с рефакторингом слоёв — откат фаз перестанет быть атомарным |

## Фазы

### 1. Composition и вход главного процесса

- Зафиксировать текущее дерево коммитом-чекпойнтом (репозиторий проектный, git-sync нет), чтобы
  откат фаз не смешивался с WIP. Перед этим — прогнать гейт и убедиться, что базовая линия зелёная.
- `src/composition/infrastructure.module.ts` — `buildInfrastructure(config)`: `FsUploadsRepository`,
  `FsAnimationsRepository`, `LibImageInfoAdapter`, `LibAnimationAssemblyAdapter`, `SystemClockAdapter`,
  очередь рендера (`render` из `workers`).
- `src/composition/application.module.ts` — `buildApplication(infra, config)`: `CleanupUploadsUseCase`,
  `SaveUploadUseCase`, `ExportAnimationUseCase`, `FindAnimationUseCase`.
- `src/composition/presentation.module.ts` — `buildPresentation(infra, application, config)`:
  `start()` (вызов `createBunServer` с `saveUpload`/`render`/`exportAnimation`/`findAnimation`) и
  `runCleanup()` (вызов `CleanupUploadsUseCase` и логирование результата).
- `src/composition/root.module.ts` — `composeApp(config)` в порядке infra → application → presentation;
  `src/composition/index.ts` — баррель.
- `src/entrypoints/main.ts` — `loadConfig(process.env)` → `mkdir(config.uploadsDir)` → `composeApp` →
  `await presentation.start()` → первый `runCleanup()` и `setInterval(..., config.cleanupIntervalMs).unref()`
  (перенос из `src/index.ts`); `unref` у таймера сохранить, обработчики сигналов не добавлять.
- Удалить `src/index.ts`; обновить `packages/server/package.json` (`dev`, `start`), `Dockerfile:62`,
  `docker-compose.yml:33`.
- `packages/server/tests/harness.ts` — собирать сервер теми же модулями с тестовым конфигом
  (умолчания `loadConfig({})` + переопределения каталога/порта/лимитов), а не дублировать сборку.
- `packages/server/AGENTS.md` — убрать `bnd-05`, `bnd-08`, `rel-01`; добавить `nam-04`.
- Проверка: `bun run --filter @xtc-toaster/server typecheck`, `lint`, `bun test`; `bun run server:dev`
  поднимается, `/healthz` отвечает 200, ws-рендер проходит; `docker build --target test .` (если
  гоняется локально).
- Откат: вернуть `src/index.ts` и три внешние точки входа; удалить `composition/` и `entrypoints/`.

### 2. Рендер за порт

- `src/domain/graph-error.ts` — перенос класса из `run-graph.util.ts`.
- `src/domain/image.ts` — `Pixels` (`Uint8ClampedArray`), `ImageSize`; без `lib`.
- `src/domain/render-plan.ts` — `planGraph(expanded, maxLayers)`: ancestry, скрытые строки, `pulls`,
  лимит слоёв; тип `RenderPlan` (`byId`, `into`, `pulls`, `input`, `output`); бросает `GraphError`.
- `src/domain/render-ops.ts` — `RenderOps`: `apply(node, pixels, size): Pixels` и
  `compose(rows, size): Pixels`; типы `PixelNode` (исключает input/layers/output/animation/delay/
  value/factor/группы) и `RenderRow` (`pixels`, `blendMode`, `opacity`).
- `src/domain/render-engine.ts` — `renderPixels(plan, input, ops)`: pull с копией буфера на fan-out,
  `opacity`-арифметика (узел `opacity` не доходит до порта), сборка строк снизу вверх, обёртка ошибок
  lib в `GraphError("error.render_failed", { nodeId })`.
- `src/domain/index.ts` — баррель.
- `src/application/ports/load-image.port.ts` — `LoadImage`: `imageId → ({ data: Pixels } & ImageSize) | null`;
  `src/application/ports/index.ts` — добавить экспорт.
- `src/application/use-cases/render.use-case.ts` — `RenderUseCase({ renderer: RenderOps })`,
  `execute(graph, loadImage, maxLayers)`: `validateGraph` → `expandGroups` → `planGraph` →
  `loadImage` (ошибки `error.no_image`/`error.image_not_found`) → `renderPixels` → `{ data, width, height }`;
  `src/application/use-cases/index.ts` — добавить экспорт.
- `src/infrastructure/adapters/lib-render.adapter.ts` — `RenderOps` на `@xtc-toaster/lib/domain`:
  switch «тип узла → метод `Layer`», переводы единиц (mm→px, %→px, deg→shear, hex→`Color`, `Channel`),
  `Composition` для `compose`; переводы — приватные функции файла; `src/infrastructure/adapters/index.ts`
  — добавить экспорт.
- `src/infrastructure/workers/render.worker.ts` — `startRenderWorker({ renderer })`: `self.onmessage`,
  вызов `RenderUseCase`, png через `@xtc-toaster/lib/infrastructure`, `loadUpload`, `outPath`/base64,
  `GraphError` из домена.
- `src/infrastructure/workers/render-queue.worker.ts` — `RenderRequest`/`RenderReply` объявляются здесь
  (вызывающий владеет контрактом), `render.worker.ts` импортирует их отсюда; URL воркера →
  `../../entrypoints/render.entrypoint.ts`; `src/infrastructure/workers/index.ts` экспортирует очередь
  и `startRenderWorker`.
- `src/composition/render.module.ts` — `buildRenderWorker()` = `{ renderer: new LibRenderAdapter() }`;
  `src/composition/index.ts` — экспорт.
- `src/entrypoints/render.entrypoint.ts` — `startRenderWorker(buildRenderWorker())`.
- Удалить `src/application/shared/run-graph.util.ts`, `application/shared/index.ts` и
  `export * from "./shared"` из `src/application/index.ts`.
- Поправить комментарии, ссылающиеся на `shared/run-graph.util.ts` (в `repositories/uploads.repository.ts`
  и воркере).
- `packages/server/eslint.config.js` — `applicationPackages: ["@xtc-toaster/contract"]`; убрать группу
  `@xtc-toaster/lib/*` (запрет межслойных относительных путей оставить); `deepImports` не трогать.
- `packages/server/AGENTS.md` — снять `bnd-03`; корневой `AGENTS.md` — обновить server-абзац.
- Проверка: `grep -R "@xtc-toaster/lib" packages/server/src/application` пуст; `typecheck`/`lint`/
  `test` зелёные; `tests/degas.test.ts` — прежние хеши; вручную — png и gif через UI
  (`localhost:5173`, `?toast=` из `tests/toasts/`).
- Откат: вернуть `run-graph.util.ts` и его вызов в воркере, удалить `domain/`, `RenderOps`, адаптер,
  `render.module.ts`, `render.entrypoint.ts`; вернуть URL очереди, `applicationPackages` и
  `no-restricted-imports`; вернуть `bnd-03` в `AGENTS.md`.

### 3. Тесты

- `src/domain/render-plan.test.ts` — ancestry, лимит слоёв, скрытые/несвязанные строки; без пикселей
  и без фикстуры.
- `src/domain/render-engine.test.ts` — фейковый `RenderOps`: fan-out копирует буфер, порядок строк,
  накопление `opacity`, `error.render_failed` с `nodeId`.
- `src/application/use-cases/render.use-case.test.ts` — ошибки `validateGraph` (контракт),
  `error.no_image`/`error.image_not_found`, порядок шагов; фейковый `RenderOps`.
- `src/infrastructure/adapters/lib-render.adapter.test.ts` — единицы и геометрия на синтетической
  картинке (2×2, 101×201), бленд-режимы; фикстура `lib/tests/fixtures/poppies.jpg` для хешей.
- `tests/degas.test.ts` — golden-хеш не меняется; `tests/harness.ts` уже на composition (фаза 1).
- Удалить `run-graph.util.test.ts` (его кейсы распределены выше).
- Проверка: корневой `bun run typecheck && bun run lint && bun run test`;
  `docker build --target test .`; хеши `degas` и ручной прогон `tests/toasts/` не изменились.
- Откат: тесты лежат рядом с кодом и уходят вместе с откатом фазы 2; прежний `run-graph.util.test.ts`
  возвращается из чекпойнта.

## Риски и открытые вопросы

- 76 незакоммиченных файлов: без чекпойнта откат фазы смешается с WIP и станет неотделимым.
  Рекомендация — коммит до фазы 1.
- `apply` мутирует буфер на месте и возвращает его же (`layer.imageData`): движок обязан копировать
  на fan-out. Это правило порта; зафиксировать комментарием в `render-ops.ts` и тестом в
  `render-engine.test.ts`, иначе `fill`/`tint` начнут делиться буфером молча.
- `compose` обязан сам печь `opacity` строк (< 1); ошибка здесь меняет golden-хеш `degas` — проверять
  именно им.
- `RenderUseCase` возвращает пиксели, png кодирует воркер. Если понадобится png в `application` —
  это смена контракта, а не деталь фазы.
- `entrypoints/render.entrypoint.ts` — URL для `new Worker`; Bun резолвит `.ts`, но проверить в
  `bun --watch` и в собранном образе (Dockerfile копирует `packages/server` целиком).
- Открытый вопрос 1: подтвердить, что порт — именно `RenderOps` (движок в домене), а не один порт
  `Render` с `runGraph` целиком. Рекомендация — оставить как в плане: алгоритм чистый и тестируемый
  фейком, lib изолирован. Если владелец хочет один порт, фаза 2 сжимается, но тесты без `canvas`
  теряются. Запись `2026-12-12_server-domain-graph-error.md` читается двояко.
- Открытый вопрос 2: `nam-04` — аудит 12.12 утверждает, что отступление записано, в
  `packages/server/AGENTS.md` его нет. Добавить запись (рекомендация) или считать конфиг 1.10.0
  достаточным и не записывать?
- Открытый вопрос 3: `rel-02`/`rel-03`/`rel-08` (логгер, `unhandledRejection`/`uncaughtException`,
  `/healthz`) — отдельная задача; в этой серии не делать. Подтвердить, что релиз 1.0 их не требует
  раньше.
- Что проверяется только вручную: ws-рендер и gif в браузере, перезапуск воркера в dev, поведение
  под нагрузкой — в автоматический гейт не входит.
