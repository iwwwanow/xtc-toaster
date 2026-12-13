---
status: done
topics: [release-1.0, wave-b, worktrees]
---
# 2026-12-13 — закрытие волны B и две последующие задачи

### Сделано
*   Закрыта волна B программы от 12.12: ветки `refactor/server-reliability` и `refactor/contract-lib-compliance` влиты в `master` (merge-коммиты `3076784`, `8dd7464`). Конфликтов нет.
*   Перед удалением worktree-репозитория `contract-lib` закоммичен дневник `2026-12-13_contract-lib-compliance.md` (`e99648a`), иначе он остался бы незакоммиченным.
*   Гейты на объединённом дереве: `typecheck` — 0 ошибок (svelte-check 0/0), `lint` — чисто, `test` — lib 190, contract 287, server 182, web 354, toasts 8; все pass. В дневнике contract-lib было 284 теста контракта — +3 дала задача 2 (`ServerConfigSchema`).
*   Worktrees волны B и локальные ветки удалены; docs-коммит `e16b4db` и дневник (`6535bdc`) запушены в `origin/master`.
*   Обновлена документация: `journal/planning.md` (закрытие п. 2, 3; добавление 7, 8), планы `2026-12-12_server-reliability.md`, `2026-12-12_contract-lib-compliance.md`, `2026-12-12_release-1.0.md` (статусы, фаза 1).
*   В `journal/backlog/2026-12-12_release-1.0-parallel-sequence.md` добавлены волна D и промпты задач 7 (`feat/web-render-limits`) и 8 (`chore/eslint-closed-packages`).
*   Подготовлены worktrees: `iwwwanow_xtc-toaster-web-limits` (от `e16b4db`, `.env`, `bun install`) и `iwwwan_architecture-eslint-closed` (от `61a963f`, `bun install`).
*   Обе задачи запущены 13.12 двумя отдельными сессиями параллельно.

### Решения
*   Владелец проекта утвердил задачи 7 и 8 13.12.
*   7 идёт до 1.0: QA релиза (фаза 2 плана 5) уже проверяет `GET /api/config` и `+`, без 7 пункт закрыть нечем. Мерж 7 — до старта QA.
*   8 релиз не держит: живёт в `iwwwan_architecture`, пин конфига поднимается в фазе 1 задачи 5, если её релиз выйдет раньше; иначе — отдельным `chore` после 1.0.
*   Задачи независимы: 7 трогает только `packages/web` в xtc-toaster, 8 — другой репозиторий; общих файлов нет.
*   Релиз 1.0 (задача 5) — в основном чекауте после мержа 7; ручной тест и явное согласие владельца обязательны.

### Проверка
*   Тесты всех пакетов проходят (см. выше).
*   CI на `e16b4db` (run 49099860074) зелёный: typecheck/lint/test, semantic-release (без релиза), образ. `docker build --target test` локально не запускался (нет buildx) — закрыт CI.
*   `git merge-tree` перед мержем показал отсутствие конфликтов; реальные мержи прошли чисто.

### Подводные камни
*   `bun install` в `iwwwanow_architecture` меняет `bun.lock`: запись workspace-пакета `@iwwwanow/eslint-config` там осталась 1.10.0 после релиза 1.11.0. Изменение не закоммичено — решает сессия задачи 8.
*   В `iwwwan_architecture` незакоммичены `journal/plans/2026-12-12_eslint-config-subpaths-and-playbook.md` и `journal/diary/2026-12-12_eslint-config-subpaths-and-playbook.md` — не трогать.
*   Хранилище на legacy-раскладке `docs/`; переезд — `bun ~/.agents/scripts/docs/migrate-docs-layout.ts --apply ~/Projects/iwwwanow_xtc-toaster` (сам не переезжает).

### Остаток
*   Две сессии по задачам 7 и 8 — в работе с 13.12.
*   После 7 — мерж в `master`, затем задача 5 (релиз 1.0) в основном чекауте.
*   8 — релиз конфига; пин в фазе 1 задачи 5 или отдельным `chore` после 1.0.
