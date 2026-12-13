# 2026-12-13 — Волна A закрыта, волна B передана двум сессиям

Волна A (рефакторинг композиции сервера и компонентов web) закрыта. Влиты ветки
`refactor/server-composition` (merge `bb2f349`, 4 коммита: `fa591de`, `3aa005f`, `038bc66`, `20a2fe3`) и
`refactor/web-components` (merge `690cdcf`, 7 коммитов `78b21f7`…`f6d2533`), порядок `1 → 4`,
конфликтов нет — файлы веток не пересекались. Worktrees волны A и её локальные ветки удалены.
Docs-коммит `ceb9042` запушен в `origin/master`, CI Release (run 49095195319) зелёный; релиза нет —
`refactor` / `chore` / `docs` не триггерят semantic-release, тег остался `v0.15.1`.

### Сделано
- Пин `@iwwwanow/eslint-config` обновлён до `1.11.0` (коммит `7211843`) в `packages/web/package.json` и `packages/server/package.json`. `bun install` выполнен с `NODE_AUTH_TOKEN=$(gh auth token)`.
- Созданы два worktrees для волны B от коммита `ceb9042`:
    - `/home/iwwwanow/Projects/iwwwanow_xtc-toaster-server-reliability` (ветка `refactor/server-reliability`).
    - `/home/iwwwanow/Projects/iwwwanow_xtc-toaster-contract-lib` (ветка `refactor/contract-lib-compliance`).
- В каждом worktree скопирован `.env`, выполнен `bun install`, работа передана двум отдельным сессиям.
- Актуализирована документация: `journal/planning.md`, `journal/backlog/2026-12-12_release-1.0-parallel-sequence.md` (промпты 2/3/5, статусы), `journal/plans/2026-12-12_server-composition-render-port-2.md`, `2026-12-12_web-components.md`, `2026-12-12_release-1.0.md` (статус), `journal/plans/2026-12-12_server-reliability.md`, `2026-12-12_contract-lib-compliance.md`.

### Решения
- Порядок мержа веток B: `2 → 3 → 5`, основной чекаут зафиксирован на `master`.
- Дыра в ESLint: `@xtc-toaster/lib/infrastructure` из `application` проходит, а `@xtc-toaster/toasts` ловится только `import-x/no-extraneous-dependencies`. Причина — `applicationPackages: ["@xtc-toaster/contract"]` без подпути: правило `applicationSubpathPatterns` в `@iwwwanow/eslint-config` 1.11.0 не строится, boundaries видит резолвленный файл workspace и пропускает. Сегодня `application` lib не импортирует, релиз не блокируется; правка — в `iwwwanow_architecture`, пункт добавлен в `journal/planning.md` и `journal/plans/2026-12-12_release-1.0.md` (фаза 1).

### Проверка
- `bun run lint` на `1.11.0` пройден.
- Гейты влитого `master`: `bun run typecheck` (svelte-check, 0 ошибок / 0 предупреждений), `bun run lint`, `bun run test` (web: 354, server: 149).

### Подводные камни
- `bun install` требует `NODE_AUTH_TOKEN`, иначе 401 от `npm.pkg.github.com`.
- Пробный файл вне каталогов, покрытых конфигом ESLint, даёт «File ignored because no matching configuration was supplied» — импорт класть в целевой каталог; иначе проба ничего не проверяет.
- Merge в основной чекаут с незакоммиченными `docs/` безопасен, только пока ветка эти файлы не трогает.

### Остаток
- Выполнение волны B в двух сессиях: `2 → 3`.
- Задача 5 (релиз 1.0) в основном чекауте после мержа.
- Исправление boundaries в `iwwwanow_architecture`.
