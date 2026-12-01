# 2026-12-01 — раскладка packages/web по слоям: линтер и направление

Продолжение `docs/diary/2026-11-30_web-layers-refactor.md` (этапы 0–1). План —
`docs/backlog/2026-11-30_web-architecture.md`. Ветка `refactor/architecture`: origin `f76033b`,
локально `0f5f430` (один коммит впереди — планирование). Этапы 0–2 закрыты; следующий — 3
(`animation`).

## Сделано

- **Этап 2** (`475166e`, `8555d8c`) — flat eslint: локальные `file-name` (кебаб-кейс + скоуп по
  дереву) и `import-boundaries` (баррели, в `application` только контракт, xyflow type-only), плюс
  `svelte/base`. 33 нарушения были прямыми импортами `session`; переведены на `../../state` (32 файла)
  и `../controls` (один).
- **Направление зависимостей** (`787b041`) — community `eslint-plugin-boundaries` 7.4.5
  (`boundaries/dependencies`) и `eslint-import-resolver-typescript` 4.4.5. Политика: `entrypoints` →
  все три слоя, `presentation`/`infrastructure` → `application`, `application` → только себя. Тесты
  исключены; `presentation` → `infrastructure` пока разрешён двум файлам — `editor.store.svelte.ts` и
  `workspace.layout.svelte` (`TODO` этапа 5–6).
- **Слои-пакеты** (`787b041`) — `src/<layer>/package.json`: `web/<layer>`, `private`, `type: module`,
  зависимости слоя. Импорты в `entrypoints` — по имени (`web/presentation`); резолв —
  `tsconfig.json` `paths` + `vite-tsconfig-paths`.
- **Планирование** (`0f5f430`) — релиз сдвинут на 07.12 (сначала рефактор и ручные тесты), `groups`
  отмечен `[x]`, спринт 7 продолжается, добавлен пункт «web: architecture by layers» со статусом
  этапов 0–2 и следующими 3–7.

## Решения и подводные камни

- Кастомные резолверы не понадобились: межслойные импорты идут в баррели `index.ts`, `.svelte` через
  слои не импортируются; TS-резолвер читает `paths`, Vite — `vite-tsconfig-paths`.
- `web/application` — не workspace-пакет: Bun отвергает такой `name` («not a valid install folder
  name»), поэтому имена работают только через `paths`, а `package.json` — метаданные и задел под
  `import-x/no-extraneous-dependencies`.
- `baseUrl` в `tsconfig` не нужен и в TS 7 даёт warning; `paths` работают без него.
- `no-extraneous-dependencies` берёт ближайший `package.json`, type-импорты по умолчанию не проверяет —
  поэтому xyflow в `application` (`import type`) ему пока не мешает. Правило отложено (этап 7).
- Локальные `file-name` / `import-boundaries` остались; перенос на community-плагины записан в
  planning (этап 7).

## Проверки

`lint` — 0, `svelte-check` — 0, web `bun test` — 235 pass, `vite build` — 0, `bun install` — без
изменений. Dev-сервер после перехода на `web/presentation` не перезапускали; в браузере UI не
открывали — только сборка, типы, тесты и линтер.

## Остаток

- **Этап 3** — `animation`: 18 юс-кейсов + хуки, распил `animation/index.test.ts`; подписи и
  `delayRowName` — в `labels.hook.ts`.
- Этап 4 — `layers` / `delay` / `history` / `graph` / `groups` и `application/entities` (xyflow уходит
  из `application`).
- Этап 5 — порты, `EditorRepository`, DI в `main.ts`, переход A → C; снимет два временных исключения
  `presentation` → `infrastructure`.
- Этапы 6–7 — presentation/entrypoints, `composition-root.ts`, мелочи; в planning — перенос локальных
  правил и `no-extraneous-dependencies`.