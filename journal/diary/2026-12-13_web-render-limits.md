---
status: done
topics: [web, server, limits]
---
# 2026-12-13 — Лимит слоёв в вебе: GET /api/config, store лимитов, disabled +

Работа по плану `journal/plans/2026-12-12_server-reliability.md` (веб-часть фазы 4). Worktree `~/Projects/iwwwanow_xtc-toaster-web-limits`, ветка `feat/web-render-limits` от master `e16b4db`. Один коммит `372e51b` (`feat(web): cap the layers + with the server's render limit`). Влита в `master` 13.12 мержем `--no-ff`; гейты на объединённом дереве зелёные. Хеши — в `journal/backlog/2026-12-12_release-1.0-parallel-sequence.md`.

### Сделано
*   **Порт (`server-config.port.ts`):** `ServerConfigPort { load(): Promise<ServerConfig> }` в `application/ports` — HTTP в `application` нет.
*   **Адаптер (`http-config.adapter.ts`):** `GET /api/config` с дедлайном `5_000` мс (через `AbortSignal.timeout`). Парсинг `ServerConfigSchema`. Тесты покрывают 200, 500, битый ответ (`renderMaxLayers: 0`) и таймаут.
*   **Store лимитов (`limits.store.svelte.ts`):** `LimitsState` хранит `renderMaxLayers` (`$state`) и считает текущие слои через `countLayers`. Логирует ошибки в `console.error` при сбое конфига.
*   **Счётчик (`layer-count.util.ts`):** обход графа от выхода назад, считаются только видимые и связанные ряды нод `layers` на этом пути — как в серверном `render-plan.ts`. Тесты: 5 случаев (без нод `layers`, ряды нескольких нод, скрытый ряд, висячий ряд, оторванная нода).
*   **UI:** кнопка `+` в `layers-node.component.svelte` — `disabled={session.locked || !session.canAddLayer}`, подсказка из `addLayerTitle` (ключ `layers.limitTitle`).
*   **Wiring:** `composition/infrastructure.module.ts` создаёт `HttpConfigAdapter`, `presentation.module.ts` передаёт порт в `SessionDependencies` → `Session.serverConfigPort`; `entrypoints/main.ts` после `connect()` вызывает `void session.loadLimits()` (на `?menu` — нет). Конфиг читается один раз при старте, не на реконнекте ws.

### Решения
*   **Анцестри-правило в счётчике:** первая версия была наивной и давала дрейф при наличии оторванных слоёв. Счётчик полностью переписан на «серверный» алгоритм обхода.
*   **Private-геттер в сторах:** из-за правил Svelte 5 runes `$derived` внутри классов не может обращаться к полям до инициализации — использован паттерн `private get session()`.
*   **Fail-silent лимитов:** если конфиг недоступен (502/504), лимит не применяется — пользователь работает без ограничения.

### Проверка
*   `typecheck`, `lint` — чистые. `test` — 363 pass (в т.ч. 4 adapter, 5 counter). `bun run build` успешен.
*   Вручную: сервер 3000 отдает `{"renderMaxLayers":4}`, прокси вит-сервера (5173) транслирует корректно. Остановка сервера (502) заставляет адаптер бросать исключение, а `limits.store` логирует ошибку и оставляет лимит пустым (ожидаемое поведение).
*   *Примечание:* проверка disabled-состояния `+` «вживую» не проводилась (отсутствие браузера в сессии).

### Подводные камни
*   **Случайная потеря файла:** файл `layer-count.util.test.ts` единожды исчез сразу после `tools.opencode.session.move` (гонка записи). Рекомендуется сверяться с `git status` после любого `write` в новом worktree.
*   **Синтаксис Svelte runes:** `$derived` в классе, читающий `this` напрямую, падает с ошибкой инициализации. Getter — обязательный паттерн для этого проекта.
*   **Конфликт с группировкой:** внутри групп счётчик видит текущий уровень (без множителя инстансов), сервер при этом может отказать в рендере. Требует уточнения в спеке, но пока — ограничение метода.

### Остаток
*   Веб-проверка (браузер) `+` при достижении лимита — в ручном прогоне релиза 1.0.
*   Внутри групп счётчик видит только текущий уровень, без множителя инстансов: сервер может отказать в рендере, хотя `+` доступен. Уточнить в спеке лимитов отдельной задачей.
*   Фаза 4 плана `journal/plans/2026-12-12_server-reliability.md` закрыта после мержа.
