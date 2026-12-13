---
status: done
topics: [server, reliability, logging]
---
# 2026-12-13 — Надёжность сервера: логгер, дедлайн рендера, health

Работа по плану `journal/plans/2026-12-12_server-reliability.md` (фазы 1–5). Отдельный worktree
`~/Projects/iwwwanow_xtc-toaster-server-reliability`, ветка `refactor/server-reliability` от master `ceb9042`;
позже влит локальный master (только документация, `c328465`). Ветка не запушена и не смержена — мерж за владельцем.
История: `3aacdf5`, `e722156`, `5b0be35`, `0043d10`, `c328465`.

### Сделано
*   **Логгер (`3aacdf5`):** `application/ports/logger.port.ts` (`Logger`: info/warn/error/debug + `child`),
    `infrastructure/adapters/console-logger.adapter.ts` (одна строка на событие, ошибки в stderr, без chalk) и
    `infrastructure/shared/redact.helper.ts` (`registerSecret`, `registerPattern`, `redact`, `describeError` без поля
    `path`). `buildInfrastructure` создаёт `ConsoleLoggerAdapter("server")` и детей `uploads`/`render`/`cleanup`;
    `cleanup.worker.ts` принимает `Logger`, `entrypoints/main.ts` и `cleanup.entrypoint.ts` логируют через него.
    Секретов пока нет — реестр пуст, но канал один.
*   **Дедлайн и health (`e722156`):** `createRenderQueue(workerUrl, { env, timeoutMs, log })`, таймер стартует в
    `run()`; по истечении — лог, `terminate`, `reject(new GraphError("error.render_timeout"))`, воркер обнуляется,
    следующий рендер поднимает новый. `config.ts`: `renderTimeoutMs` (`RENDER_TIMEOUT_MS`, 60 000), `healthMaxLagMs`
    (`HEALTH_MAX_LAG_MS`, 5 000), `healthIntervalMs` (1 000). `presentation/handlers/health.handler.ts` —
    `createHealthMonitor` (`start`/`stop`/`handle`, 503 `stale for Nms`), `/healthz` — `health.handle`. В
    `entrypoints/main.ts` обработчики процесса: `unhandledRejection` — лог, процесс живёт; `uncaughtException` —
    лог + `exit(1)`.
*   **Upload (`5b0be35`):** `upload.too_large` несёт `megabytes` (`Math.floor(UPLOAD_MAX_BYTES / 1_000_000)` = 10);
    пиксельный лимит выделен в `upload.too_many_megapixels` (`{ megapixels: 2 }`); `FsUploadsRepository` проверяет
    `imageId` регуляркой uuid до `join` (`load` → `null`, `save` → `Error`); вытеснение логируется как
    `uploads: N evicted, the quota is full`. Ответ `POST /api/images` не менялся.
*   **Конфиг (`0043d10`):** `ServerConfigSchema { renderMaxLayers }` в `packages/contract/src/config.ts`;
    `GET /api/config` отдаётся в `bun-server.transport.ts` до static fallback.
*   В `packages/web` изменена одна строка локализации (текст `upload.too_large` и новая `upload.too_many_megapixels`) —
    без неё расходятся реестр контракта и web-тест. Клиентская часть лимита слоёв не делалась.

### Решения
*   **Отдельный ключ ошибки для пикселей:** текст про MB не может показать мегапиксели; переиспользовать
    `upload.too_large` значило врать в тексте.
*   **Вытеснение логирует репозиторий:** ему передаётся логгер, сигнатура `save` не меняется, `application` про лог
    не знает.
*   **Health в presentation-модуле:** монитор создаётся и стартует/останавливается вместе с сервером, а не в
    `entrypoints/main.ts`, как значилось в плане. Отступление маленькое, но записано.
*   **Юс-кейсы логгер не получают:** в `application`/`domain` логов нет, передавать туда логгер — мёртвая зависимость.

### Проверка
*   `typecheck`, `lint`, `test` всех пакетов зелёные: server 182, contract 281, web 354; `grep -rn "console\."
    packages/server/src` — только `console-logger.adapter.ts`.
*   Вручную на живом сервере: `/healthz` 200, `/api/config` → `{"renderMaxLayers":4}`, upload poppies 201, ws-рендер
    отдаёт png (~183 мс); при `HEALTH_MAX_LAG_MS=1` — 503 `stale for …ms`; при `RENDER_TIMEOUT_MS=1` ws получает
    `{"type":"render-error","key":"error.render_timeout"}` и в лог уходит `render timed out after 1ms — the worker is
    killed and replaced`.
*   gif/mp4-экспорт остаётся под интеграционными тестами `tests/server.test.ts` (реальный ffmpeg) — зелёные.
*   Независимое ревью ветки субагентом: без блокеров.

### Подводные камни
*   **Docker-гейт не подтверждён:** `docker build --target test` требует BuildKit и секрет для приватного npm-реестра;
    плагина buildx в системе нет, standalone `buildx v0.30.1` скачан в `/tmp/opencode/docker-buildx`, сборка запускалась
    и была прервана на шаге #13 (`Canceled: context canceled`). Остаётся за CI или повторным прогоном.
*   **Проверка health через `SIGSTOP`:** замороженный процесс не отвечает вообще (curl → 000), а после `SIGCONT`
    интервал тикает сразу; 503 проверен снижением `HEALTH_MAX_LAG_MS`, unit-тесты покрывают `stale for Nms`.
*   **Шум в тестах:** `INFO [render] render worker started` теперь в выводе тестов — старт воркера логируется по плану.
*   **Потеря файловых записей:** правки через инструментарий иногда «терялись» — содержимое стоит проверять `grep`-ом
    после записи.

### Остаток
*   Перезапустить `docker build --target test` со standalone buildx или доверить CI.
*   Веб-часть фазы 4 (адаптер `GET /api/config`, store лимитов, disabled `+` в `layers-node`) — отдельная задача.
*   Мерж ветки — за владельцем.

*Примечание: хранилище всё ещё на legacy-раскладке `docs/`. Переезд: `bun ~/.agents/scripts/docs/migrate-docs-layout.ts --apply ~/Projects/iwwwanow_xtc-toaster`.*
