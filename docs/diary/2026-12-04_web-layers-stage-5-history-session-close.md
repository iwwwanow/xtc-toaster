# 2026-12-04 — веб-слои, этап 5: закрытие сессии после истории

История поверх порта сделана в этой же сессии; что именно и почему — в
`2026-12-04_web-layers-stage-5-history.md` (порт `HistoryRepository`, `InMemoryHistoryRepository`, юс-кейсы
`record-step` / `undo` / `redo`, store). Ниже — только состояние на конец сессии и решение о следующем шаге.

## Состояние

- ветка `refactor/architecture`, worktree чистый; `2c69341` — код, `2c2e7dc` — документация (план, `AGENTS.md`,
  дневник), не запушено;
- `packages/web`: lint 0, svelte-check 0, 298 тестов, vite build 0. Корень: typecheck зелёный, contract 276,
  lib 190, toasts 8, web 298, server 132;
- headless-браузер: `clear graph` → Ctrl+Z вернул граф → эхо сохранения через 700 мс не создало шаг (redo жив) →
  redo вернул очищенный граф.

## Решение о следующем шаге

Дальше — DI в `entrypoints/main.ts`. Сборка репозиториев уходит из модуля `editor.store.svelte.ts`, но
компоненты до этапа 6 импортируют `session` из `web/presentation`, поэтому нужно решить, как сессия попадает в
дерево: фабрика + модульный `session`, который инициализирует `main.ts`, либо проп до `WorkspaceLayout` уже на
этом шаге (глубже — этап 6).

Если DI упрётся в глобальный `session`, сначала юс-кейсы поверх портов `save-editor` / `load-editor`: они уносят
`toSaved`, `fromSaved`, `loadSaved` и `save` из store и `workspace.layout.svelte`, после чего сборка в `main.ts`
становится механической.

## Остаток

- DI в `entrypoints/main.ts`, затем `composition-root.ts` на этапе 6.
- Юс-кейсы поверх портов: `upload-image`, `render-frame`, `download-file`, `export-toast` (и `save-editor` /
  `load-editor`, если пойдут раньше DI).
- `session` глобальный, компоненты импортируют его напрямую — этап 6 (пропсы + `editor.context.ts`).
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
