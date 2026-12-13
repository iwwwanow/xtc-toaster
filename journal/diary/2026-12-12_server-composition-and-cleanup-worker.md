# 2026-12-12 — Сервер: composition, домен рендера, очистка в воркере

Работа выполнялась по плану `journal/plans/2026-12-12_server-composition-render-port-2.md` (старый `...-port.md` устарел). Ветка `refactor/server-composition` создана от master `c152146`, master не тронут, ветка не запушена. История: 4 коммита (`fa591de`, `3aa005f`, `038bc66`, `20a2fe3`).

### Сделано
*   **Композиция:** `src/index.ts` удалён. Логика ушла в `packages/server/src/composition/`: модули `infrastructure`, `application`, `presentation` (с `start()`/`stop()`), `root` (`composeApp`). Вход — `entrypoints/main.ts` с `loadConfig` → `composeApp`; `package.json`, `Dockerfile` и `docker-compose.yml` указывают на него. Харнесс `tests/harness.ts` собирает тем же `composeApp` и возвращает `{ url, close }`. Сняты отступления `arch-bnd-05`/`arch-bnd-08`.
*   **Домен:** Реализован `domain/{graph-error,image,render-plan,render-ops,render-engine}.ts`. Порт `RenderOps` реализован в `infrastructure/adapters/lib-render.adapter.ts`. `RenderUseCase` в `application` теперь принимает `renderer`, `loadImage` и `maxLayers`. Удалён `application/shared/run-graph.util.ts`. Настройка `eslint.config.js`: `applicationPackages` ограничены `["@xtc-toaster/contract"]`, удалён локальный блок `no-restricted-imports`. Снят `bnd-03`.
*   **Очистка:** `CleanupUploadsUseCase` с узкими контрактами `UploadsCleanup` / `AnimationsCleanup`. Реализация в `uploads-files.repository.ts` / `animations-files.repository.ts` без `lib`. Процесс запускается через `cleanup.worker.ts` + `cleanup.entrypoint.ts` + `composition/cleanup.module.ts`. `startCleanupProcess` в `infrastructure.module` использует `unref()` для `Worker` и `terminate()` при остановке; `main.ts` больше не содержит `setInterval`.
*   **Тесты:** Покрыты `domain/render-plan.test.ts`, `domain/render-engine.test.ts` (фейковый `RenderOps`), `application/use-cases/render.use-case.test.ts`, `infrastructure/adapters/lib-render.adapter.test.ts`, `infrastructure/workers/cleanup.worker.test.ts`. `tests/degas.test.ts` подтвердил хеши.

### Решения
*   **RenderOps порт:** вместо `runGraph` целиком реализован порт `RenderOps`. Это позволило тестировать домен без `canvas` и изолировать инварианты графа.
*   **Кодеки:** PNG-кодирование оставлено в рендер-воркере.
*   **Очистка:** выделена в отдельный воркер, а не `setInterval` в main, для изоляции ответственности.
*   **Импорты:** узкие контракты репозиториев + ленивые codec-импорты (через `await import`) для `loadUpload` / `encodePng`. Иначе баррель композиции статически тянул `@xtc-toaster/lib/infrastructure` и притаскивал `canvas` во второй воркер, вызывая NAPI fatal error.
*   **Конфиг:** явный `env` при создании `Worker` для передачи каталогов тестам, при этом воркеры сами вызывают `loadConfig` для своих лимитов.

### Проверка
*   **Гейты:** корневые `typecheck`/`lint`/`test` зелёные (server: 149, web: 354). `docker build --target test` пройден (использован standalone `docker-buildx` v0.30.1, так как плагин в системе отсутствовал).
*   **Runtime:** `healthz` — 200, ws-рендер png/gif работает (worker URL корректно резолвится в `bun --watch`), очистка и рендер работают параллельно без падений.
*   **Ревью:** дифф ветки прошёл независимое ревью без замечаний.

### Подводные камни
*   **Линтер:** `boundaries` запрещают импорт `composition` из `entrypoints` глубоким путём; риск регрессии — любой новый статический импорт `lib/infrastructure` в барреле снова притащит `canvas`.
*   **Синхронизация:** `sequenceFrameName` продублирован в `animations.repository.ts`, требует ручной синхронизации с `lib`.
*   **Конфиг:** при запуске читается дважды (main + воркер).

### Остаток
Ветка готова к ревью и мержу владельцем. Затем очередь релиза 1.0. Задачи по надёжности (`rel-02` и др.) вынесены в `2026-12-12_server-reliability.md`.
