# 2026-12-12 — Дефолты конфига сервера уехали в `config.ts`

Началось с замечания к одной строке: `export const FRAMES_TTL_MS = 15 * 60_000` в
`cleanup-uploads.use-case.ts` — «выглядит как инфраструктурная деталь». Дальше оказалось, что таких
дефолтов в `application` три, а вход `packages/server/src/index.ts` держит в себе четыре роли сразу.
Работа идёт в незакоммиченном дереве ветки `refactor/web-cleanup`, поверх чужого рефакторинга того же
дня (lib на послойные баррели `./domain` / `./infrastructure`, кодирование png уехало из
`application` в `render.worker.ts`).

## Сделано

- `packages/server/src/config.ts` (53 строки) — единственное чтение `process.env`: `loadConfig(env)`,
  явный парсер `positive()` вместо zod, тип `Config`. Здесь `RENDER_MAX_LAYERS_DEFAULT = 4`,
  `RENDER_MAX_FRAMES_DEFAULT = 48`, а также `framesTtlMs` (15 мин) и `cleanupIntervalMs` (1 ч) —
  значения без env, но настройки процесса. `PORT` теперь тоже проходит через `positive()`: раньше
  `Number(env.PORT ?? 3000)` молча давал `NaN`.
- `packages/server/src/config.test.ts` — дефолты пустого env, переопределения, пустая строка = unset,
  опечатка роняет старт (`rel-01` требует именно этот файл, `nam-01` кладёт его в корень `src`).
- `application` без дефолтов: `runGraph(toast, loadImage, maxLayers: number)` — параметр обязателен,
  `RENDER_MAX_LAYERS_DEFAULT` удалён; `ExportAnimationDeps.maxFrames: number` — обязателен, удалён
  `RENDER_MAX_FRAMES_DEFAULT` и `??`-фолбэк в `execute`.
- `RenderRequest.maxLayers` в `infrastructure/workers/render.worker.ts` стал обязательным: дефолт в
  середине цепочки пропал вместе с константой.
- `src/index.ts`: 88 → 70 строк, ни `process.env`, ни чисел. Осталось: `loadConfig(process.env)` →
  адаптеры → юс-кейсы → `createBunServer` → цикл очистки.
- Тесты: `tests/harness.ts` берёт кэпы из `loadConfig({})`, юнит-тесты держат свои числа фикстурами
  (`MAX_LAYERS = 4`, `MAX_FRAMES = 48`, `FRAMES_TTL`).
- `packages/server/AGENTS.md`: отступление `arch-rel-01` снято. Остались `bnd-03`, `bnd-05`/`bnd-08`,
  `rel-02`/`rel-03`/`rel-08`.

## Решения

- **Дефолт настройки — не правило сценария.** Юс-кейс принимает число обязательным, значение приходит
  из конфига: пропавшая зависимость ловится типами, а не тихим `??`. Это же снимает «мёртвый дефолт»:
  `RENDER_MAX_LAYERS_DEFAULT = 4` в проде не работал — там `8` из env.
- **`config.ts`, а не `infrastructure`.** `rel-01` и нейминг (`@(config).ts` разрешён только в `src/`)
  оставляют одно место; в `infrastructure` для файла без скоупа есть только `*.helper.ts`, то есть
  обходной путь с последующим переездом.
- **Версия правил выше `bnd-05`:** конфиг читается один раз на старте, дальше идёт аргументом.
  `src/index.ts` пока остаётся входом (`bnd-05`/`bnd-08` — записанное отступление).

## Проверка

- `bun run typecheck` — 0 ошибок, `svelte-check` 0/0; `bun run lint` — чисто в web и server.
- `bun run test`: contract 278, lib 190, toasts 8, web 354, server 150 (было 147 + три теста конфига),
  0 fail.
- Ручной прогон сервера и UI не проводился.

## Подводные камни

- **Линтер профиля не проверяет файлы вне элементов.** `boundaries/dependencies` ограничивает только
  файлы внутри `src/entrypoints`, `src/composition` и слоёв; `src/index.ts` не принадлежит ни одному
  элементу, поэтому `bnd-05`/`bnd-08` для сервера сегодня — только review. `config.ts` в корне `src`
  по той же причине свободен: правила для него держат `rel-01` и `check-file`.
- **`rel-01` без `config.test.ts` не enforced:** «review + config.test.ts» — проверки не было до
  этого дня.
- **`import.meta.dirname` в `config.ts`** даёт тот же каталог `packages/server/src`, что и в
  `index.ts`, поэтому дефолтный `UPLOADS_DIR` (`../../../assets/uploads`) не поменялся. При переносе
  файла на другой уровень вложенности это первое, что сломается.
- **Тесты в `tests/` не линтуются:** `lint` покрывает `src/**/*.ts`, так что `harness.ts` проходит
  мимо правил границ и нейминга.

## Остаток

- `composition/` + `entrypoints/main.ts` — снять `bnd-05`/`bnd-08`: модули infra → application →
  presentation, `root.module.ts`, `index.ts` баррелем.
- Цикл очистки в `src/index.ts` — по `bnd-06` это worker, `infrastructure/workers/cleanup.worker.ts`;
  в записанных отступлениях этого пункта нет.
- Коммит и push — за владельцем; в дереве лежит и чужой рефакторинг того же дня.
