# Сервер: надёжность, логгер и лимиты клиенту

Ветка — `refactor/server-reliability`, база — `master` `ceb9042` (задача
`2026-12-12_server-composition-render-port-2.md` влита 13.12), worktree
`/home/iwwwanow/Projects/iwwwanow_xtc-toaster-server-reliability`. Зависимости от других ветвей нет;
`composition`/`entrypoints` уже в базе, проводка делается на месте.

**Статус (13.12):** закрыта, влита в `master` 13.12 (`3076784`, порядок `2 → 3`). Серверная часть
фазы 4 сделана; её веб-половина (`GET /api/config`, store лимитов, `+` в `layers`) — задача 7. Дневник —
`journal/diary/2026-12-13_server-reliability-logger-and-deadline.md`.

## Цель и приёмка

Закрыть `rel-02`/`rel-03`/`rel-08`, дедлайн зависшего рендера и мелкие долги сервера; отдать
`RENDER_MAX_LAYERS` клиенту. В конце:

- один логгер: `application/ports/logger.port.ts`, `infrastructure/adapters/console-logger.adapter.ts`;
  все аргументы проходят redaction; `console.*` в `src` остаётся только в адаптере. В
  `application`/`domain` логов нет.
- `entrypoints/main.ts` ставит `unhandledRejection` (лог, процесс живёт) и `uncaughtException`
  (лог, `exit(1)`); оба через логгер.
- `/healthz` отвечает 503, если heartbeat не тикал дольше `HEALTH_MAX_LAG_MS` (по умолчанию 5 с);
  тик — интервал 1 с.
- Очередь рендера убивает зависший воркер по `RENDER_TIMEOUT_MS` (по умолчанию 60 000), отклоняет
  запрос `GraphError("error.render_timeout")` и поднимает новый воркер на следующий рендер; смерть
  и таймаут логируются.
- `upload.too_large` несёт мегабайты, текст показывает реальный лимит; `imageId` в репозитории
  проверяется до `join`; вытеснение uploads логируется.
- `GET /api/config` отдаёт `{ renderMaxLayers }`; web при старте читает его, `+` в `layers` не
  добавляет строку сверх лимита и показывает пояснение; при недоступном конфиге поведение как
  сейчас (сервер всё равно откажет).
- `bun run typecheck`, `lint`, `test` зелёные; ручной прогон: тишина сервера → сообщение таймаута,
  зависший рендер не блокирует очередь навсегда, `/healthz` 503 после паузы процесса.

## Контекст и ограничения

- **Рабочее место — отдельный worktree.** Ветка `refactor/server-reliability` создаётся в изолированном
  worktree (`opencode.worktree_create` или `git worktree add ../iwwwanow_xtc-toaster-server-reliability
  -b refactor/server-reliability master`); основной чекаут остаётся на `master` для мержа. Свой
  `bun install` (`NODE_AUTH_TOKEN=$(gh auth token)`, `ssh-add` для uiu), свой `.env`/`PORT`/`WEB_PORT`.
  Пока задача 1 не влита, в worktree есть только `master`; проводка логгера ждёт мержа.
- Сейчас `console.*` в сервере только в `src/index.ts` (очистка и «listening»); в `application`,
  `domain`, `workers` логов нет. Логгер — почти целиком новые файлы, а не правка существующих.
- `createRenderQueue` (`infrastructure/workers/render-queue.worker.ts`) уже забывает мёртвый воркер
  и отклоняет кадр, но смерть не логирует и таймаута нет: живой зависший воркер держит очередь всех
  соединений.
- `createBunServer` (`infrastructure/presentation/transport/bun-server.transport.ts`) держит
  `/healthz` константой `ok`; `createUploadHandler` отдаёт `megapixels: UPLOAD_MAX_MEGAPIXELS * 0.5`,
  а текст web — «max ≈ {megapixels} MB» (лимит тела 10 MB → «1 MB»).
- `FsUploadsRepository`/`loadUpload` строят путь из `imageId` без проверки; комментарий ссылается на
  `2026-11-02_image-id-path-safety.md`. Сейчас id приходит из contract-zod или `crypto.randomUUID`,
  но новый вызывающий код сможет выйти из каталога.
- `RENDER_MAX_LAYERS` знает только сервер; web не знает лимита. Доставка — `GET /api/config`
  (статическая настройка), а не `/healthz` (живость) и не ws (лишнее сообщение на соединение).
- Плейбук 1.10.0: `rel-02` — один логгер, redaction, без сырых объектов; `rel-03` — обработчики
  процесса; `rel-08` — heartbeat, но он не ловит зависший воркер; дедлайн — это `rel-04`/`rel-05`
  по смыслу, закрывает известный риск.
- Вне области: `validateGraph` → zod (задача контракта), рефакторинг composition (задача 1), UI
  nam-07 (задача web).

## Решения и обоснования

| Решение | Почему | Отклонённые варианты |
| --- | --- | --- |
| Логгер — порт в `application`, адаптер в `infrastructure`, без `chalk` | `rel-02` называет порт в `application`; `chalk` тянет зависимость в образ ради цвета в логах одного сервиса | Логгер прямо в `infrastructure/shared` без порта — вторая задача снова упрётся в границы; `chalk` — лишний пакет |
| Юс-кейсы логгер не получают | В `application`/`domain` логов нет; передавать туда логгер — мёртвая зависимость. Логируют вход, воркеры, очередь, cleanup | Инжектить всем юс-кейсам «на будущее» — церемония без потребителя |
| Redaction — `infrastructure/shared/redact.helper.ts` + `describeError` | Секретов сейчас нет, но `rel-02` требует один канал и запрет сырого объекта; `describeError` не печатает Bun-`path` | Полагаться на `console.error(error)` — Bun печатает сырой объект |
| Heartbeat + дедлайн рендера — оба | Heartbeat ловит зависание главного потока; зависший render-воркер ловит только дедлайн очереди | Только heartbeat — известный риск не закрыт; только дедлайн — не видно зависания процесса |
| Таймаут стартует в `run()`, а не при постановке в очередь | Ожидание в очереди другого соединения — не зависание рендера | Таймаут с момента запроса — ложные срабатывания на занятом сервере |
| `RENDER_TIMEOUT_MS` — `config.ts`, `HEALTH_MAX_LAG_MS` — `config.ts` | Настройки процесса; `rel-01` уже собрал env в `config.ts` | Константы в адаптере — не настраиваются в проде |
| `upload.too_large` — параметр `megabytes`, не `megapixels` | Текст и смысл совпадают; сейчас лимит тела показывается как мегапиксели | Оставить имя и передавать MB — ложное имя параметра |
| `imageId` проверяется регуляркой в репозитории (uuid) | Контракт уже валидирует id, но репозиторий — последняя граница перед `join`; `load` на чужой id возвращает `null` | Брендированный `ImageId` из contract — сильнее, но тянет тип через все слои и не мешает новому вызывающему передать строку |
| `GET /api/config` с `{ renderMaxLayers }` | Статика, читается один раз при старте web; `/healthz` остаётся живостью | Поле в `/healthz` — смешивает liveness и конфиг; ws-сообщение — лишний протокол |

## Фазы

### 1. Логгер и redaction

- `src/application/ports/logger.port.ts` — `Logger` (`info`/`warn`/`error`/`debug`, `child(tag)`);
  `ports/index.ts` — экспорт.
- `src/infrastructure/shared/redact.helper.ts` — `registerSecret`, `registerPattern`, `redact`;
  `describeError` (имя, сообщение, `code`, без `path`).
- `src/infrastructure/adapters/console-logger.adapter.ts` — одна строка на событие, `error` в stderr,
  остальное в stdout; тег через `child`; без цвета.
- `src/infrastructure/adapters/console-logger.adapter.test.ts`, `redact.helper.test.ts`.
- Проводка — после мержа задачи 1: `buildInfrastructure` создаёт `logger.child("server")`; очередь,
  cleanup, вход получают его. Если задача 1 ещё не влита — фаза 1 закрывается новыми файлами и
  тестами, проводка — отдельным коммитом после мержа.
- Проверка: `bun test` в server; временный вызов логгера в тесте; `grep -R "console\\." src` — только
  адаптер (после проводки).
- Откат: удалить новые файлы; проводка откатывается вместе с коммитом.

### 2. Дедлайн рендера, обработчики процесса, health

- `createRenderQueue(workerUrl, { timeoutMs, log })`: таймер на `run`; по истечении — `discard` +
  `terminate`, `reject(new GraphError("error.render_timeout"))`; очистка таймера на ответе/ошибке;
  лог смерти воркера, таймаута и нового старта.
- `config.ts`: `renderTimeoutMs` (`RENDER_TIMEOUT_MS`, 60_000), `healthMaxLagMs`
  (`HEALTH_MAX_LAG_MS`, 5_000), `healthIntervalMs` (1_000).
- `infrastructure/presentation/handlers/health.handler.ts` — `HealthMonitor` с `start`/`stop`/
  `handle`: 503 со `stale for Nms`, если heartbeat старее предела, иначе 200.
- `createBunServer` принимает `health`; `/healthz` — `health.handle`.
- `entrypoints/main.ts` — `process.on("unhandledRejection", (reason) => log.error(...))` (живёт),
  `process.on("uncaughtException", ...)` (лог + `exit(1)`); `health.start()`, `health.stop()` при
  закрытии.
- Проверка: unit-тест очереди с фейковым воркером, который молчит → таймаут, следующий рендер
  стартует новый; тест health (старый/свежий тик); вручную — SIGSTOP главного потока? Проще:
  заглушка heartbeat с `now`; dev: рендер не проходит, сообщение через 60 с, сервер отвечает дальше.
- Откат: убрать таймер и параметры очереди, вернуть `setInterval`-логику health/константу `/healthz`,
  убрать обработчики; `RENDER_TIMEOUT_MS`/`HEALTH_*` из config.

### 3. Upload: мегабайты, imageId, вытеснение

- `packages/contract/src/error.ts` — `upload.too_large: ["megabytes"]`; `upload.ts` при необходимости;
  `packages/web/src/infrastructure/localization/en.localization.json` — текст
  «too large: max ≈ {megabytes} MB»; тесты контракта и web.
- `createUploadHandler` — `megabytes: Math.floor(UPLOAD_MAX_BYTES / 1_000_000)` или точное значение;
  тест.
- `FsUploadsFiles`/`FsUploadsRepository.save`/`loadUpload` — проверка uuid до `join`; `load`
  невалидного → `null`, `save` невалидного → `Error`; тесты с `../`, `/etc/passwd`, пустой строкой.
- Вытеснение: `save` возвращает `{ evicted: number }` или вызывает переданный callback; логгер
  пишет `uploads: N evicted`. Не менять ответ `POST /api/images`.
- Проверка: тесты контракта/репозитория/хендлера; вручную загрузить > лимита и увидеть MB.
- Откат: вернуть ключ `megapixels` и прежнюю проверку; логи вытеснения убрать.

### 4. `RENDER_MAX_LAYERS` клиенту

**Закрыто 13.12 в два приёма:** серверная половина — задача `refactor/server-reliability` (схема и
`GET /api/config`), веб-половина — задача `feat/web-render-limits` (`5e2e757`, дневник
`journal/diary/2026-12-13_web-render-limits.md`). Открыто: счётчик внутри групп не умножает инстансы,
поэтому сервер может отказать при доступном `+`; ручная проверка disabled `+` — в прогоне релиза 1.0.

- `packages/contract/src/config.ts` (или `messages.ts`) — `ServerConfigSchema = { renderMaxLayers:
  z.number().int().positive() }` + тип; `index.ts` — экспорт; тест.
- Сервер: `GET /api/config` в `createBunServer` (до static fallback), значение из config; тест
  `server.test.ts`.
- Web: порт `config` или использовать существующий HTTP-адаптер? Добавить
  `infrastructure/adapters/http-config.adapter.ts` + `composition`; store `limits` в
  `presentation/state` (или поле в `editor.store`); загрузка в `entrypoints/main.ts` до/после
  `connect`, ошибка — лог и отсутствие лимита в UI.
- `layers-node.component.svelte`: `+` disabled, когда число видимых строк достигло
  `renderMaxLayers`; title с пояснением; тест стора/утилиты, если получится без рун.
- Проверка: `typecheck`/`lint`/`test`; вручную `+` на дега (7 строк) при лимите 4/8; `GET /api/config`
  отвечает; при выключенном сервере UI работает как раньше.
- Откат: убрать endpoint/схему/адаптер/поле; вернуть `+` без ограничения.

### 5. Финальный гейт

- `grep` на `console.` в `src`; `bun run typecheck`, `lint`, `test`; `docker build --target test .`;
  ручной прогон: рендер, таймаут, health, upload, config.
- Откат: по фазам.

## Риски и открытые вопросы

- **Heartbeat и зависший воркер.** `/healthz` останется 200, если главный поток жив; это ожидаемо.
  Риск закрывает дедлайн очереди. В README/AGENTS не обещать, что health ловит рендер.
- **Таймаут и экспорт.** Экспорт рендерит кадры последовательно; таймаут на кадр (60 с) не должен
  срабатывать на дега (5.4 с/кадр на 2 MP). Если сработает — поднять до 90 с и записать.
- **Второй воркер и canvas.** Дедлайн/логгер не должны заставить cleanup-воркер импортировать полные
  репозитории; см. задачу 1.
- **Контракт `GET /api/config`.** Пока конфиг не пришёл, `+` не ограничен; сервер всё равно откажет
  рендером `error.layer_limit`. Не блокировать редактор на старте.
- **`upload.too_large`** — параметр контракта меняется до 1.0, версия `TOAST_GRAPH_VERSION` не
  меняется (это не формат тоста).
- **Открытый вопрос:** `RENDER_TIMEOUT_MS` 60 или 90 с? Рекомендация — 60 с, как у web; при
  замерах на проде поднять.
- **Открытый вопрос:** `GET /api/config` или первое ws-сообщение? Рекомендация — HTTP-эндпоинт:
  конфиг нужен до первого рендера, ws может быть занят экспортом.
