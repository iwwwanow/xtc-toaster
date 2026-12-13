# 2026-12-06 — аудит архитектуры и безопасные правки

Прогнали скилл `architecture-audit` по `xtc-toaster`. Плейбук читали в рабочем чекауте
`~/Projects/iwwwanow_architecture` — он на ветке `fix/rules-review-2026-12-06` (`HEAD 4ec4f38`,
`v1.0.0-18`), а проект записывает тег **v1.0.0** в `packages/web/AGENTS.md`. Дрейф: после тега
переписан `nam-01` (список скоупов, `.test`/`.svelte`, исключения `config.ts`/`logger.ts`,
`.localization.json`), добавлены `bnd-08` (entrypoints) и `rel-09` (ошибки UI, `proposed`),
переписан `txt-01`, сужен `sta-03`. На выводы не влияет: `bnd-08`/`rel-09` ни в одном нарушении не
участвуют, а `nam-01`/`nam-02` на ветке строже, чем на теге. Аудит идёт по текущим правилам —
записали это в отчёт отдельной находкой, а не молча.

## Что нашлось

`packages/web` профилю соответствует: слои, баррели, `composition/` → `composeApp(config)`, линтер
границ/имён/пакетов, юс-кейсы — классы с одним `execute` и тестом рядом, `import.meta.env` только в
`src/config.ts`, тексты только в `en.localization.json`, `bind` — только на локальном UI-состоянии.
Нарушения в web единичные: `layerName` в файле юс-кейса (`uc-08`), нет таймаута у `fetch`/рендера
(`rel-05`, рискованно — UI может висеть, если сервер молчит и не рвёт сокет).

Основной долг — `packages/server`: профиль `service` к нему не применялся, 9 нарушений (нет
`composition/` и баррелей, функции вместо классов с `execute`, `node:path` и `encodePng` в
`application`, конфиг без схемы, нет логгера/обработчиков процесса, `/healthz` — константа). Это уже
стоит следующей сессией в `2026-12-06_playbook-fixes.md`, аудит только зафиксировал масштаб.

`packages/lib` — реализация внутри барреля `infrastructure` и пустой слой `application` (заглушка
`Toast`, нигде не импортируется; шов описан в `2026-10-06_render-boundary.md`). Документация
отстала: README показывал снятый API lib и срок 28.11, корневой `CLAUDE.md` — «линтера нет» и
ссылку на спеку спринта 1 как на текущую структуру.

## Сделано

- `7aaa0dd` `refactor(lib)` — `imageFileToRawData` / `rawDataToImageFile` в
  `infrastructure/image-file.ts`, баррель снова только реэкспорт; `main.ts` не менялся.
- `e08764e` `refactor(web)` — `layerName` в `application/shared/layer-name.util.ts`. Раньше его
  держали в файле юс-кейса: в `labels.hook.ts` его класть нельзя (application не импортирует
  presentation), а `shared` — ровно то место, которое `uc-08` и предписывает.
- `93f892a` `docs` — README (пример на плоский API по `layer.ts`, срок 07.12, `typecheck + lint +
  tests`), `CLAUDE.md` (линтер есть только в web; спеки спринтов — история, структура — в
  `packages/web/AGENTS.md`), удалена заглушка `docs/specs/segmentation.spec.ts`.
- `e549b72` `docs(backlog)` — отчёт `journal/backlog/2026-12-06_architecture-audit.md` с таблицей
  нарушений, обсуждением и пятью предложениями плейбуку.

## Проверки

После правок: `bun run typecheck` — 0 ошибок и предупреждений, `bun run lint` — чисто,
`bun run test` — 937 pass / 0 fail (lib 190, contract 276, toasts 8, web 331, server 132).
`docker build --target test .` не гоняли: зависимостей и Dockerfile не трогали, вход CI — те же три
команды. UI в браузере не открывали — правки в web не про поведение.

## Подводные камни

- `ls`/`read` по `~/Projects/iwwwanow_architecture` периодически отвечал «no such file», через
  команду-две путь снова читался. Не искать причину в структуре репозитория — это среда; повтор
  команды решает.
- `file:line` в отчёте легко соврать: номера строк сверял после написания (`render.ts:6`, а не 7,
  `render-animation.ts:55`, а не 27). Правило «без `file:line` находка не считается» бьёт и по
  самому отчёту.
- README-пример: старый API (`mask`, `applyEffect`, `setTransform`) в коде отсутствует с 01.11 —
  сверять по `packages/lib/domain/entities/layer.ts`, а не по памяти.
- `segmentation.spec.ts` числилась в **открытой** заметке `2026-10-06_lib-tech-debt.md` — удалять
  файл без правки заметки нельзя, иначе живой бэклог ссылается на несуществующий путь.
- `crypto.randomUUID()` в `application` — четыре юс-кейса через параметр с дефолтом, `create-node`
  напрямую. Формально `tst-03`, но на id тесты не смотрят; `bnd-03` про Web-глобалы молчит —
  записано предложением к правилу, не правкой кода.

## Остаток

- Четыре решения владельца из «Открытых вопросов» отчёта: профиль `lib`-пакетов, судьба заглушки
  `Toast`, таймаут рендера и канал ошибок, слияние `image-codec.ts` с файловыми обёртками.
- Пять предложений плейбуку — оформить issue/PR в `iwwwanow/architecture` (сначала сверить с
  остатком плана `journal/plans/2026-12-06_playbook-fixes.md`, чтобы не дублировать).
- `packages/server` под профиль `service` — большая сессия: `config.ts`, `logger.ts`, `main.ts`,
  `domain/`, классы-юс-кейсы, порты и адаптеры, репозитории, `composition/`, баррели, тесты рядом.
- Ручной прогон UI после распила store (`/`, `?menu`, `?toast=<name>`, undo/redo, экспорт) — так и
  не делали.