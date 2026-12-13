# Аудит архитектуры — xtc-toaster, 06.12.2026

Плейбук: аудит шёл по рабочей ветке `fix/rules-review-2026-12-06` (`HEAD 4ec4f38`, `v1.0.0-18`),
проект записывает тег **v1.0.0** — дрейф версии есть, релевантные различия ниже. Версия и профиль
в проекте записаны только для `packages/web` (`packages/web/AGENTS.md`: v1.0.0, профиль `web`,
отступлений нет); у `lib`, `contract`, `toasts`, `server` записи нет, корневого `AGENTS.md` в
репозитории нет. Ветка `refactor/architecture`, +1 коммит к `origin`.

Проверки (06.12): `bun run typecheck` — 0 ошибок, `bun run lint` — чисто, `bun run test` — 937 pass,
0 fail (web 331, contract 276, lib 190, server 132, toasts 8). `docker build --target test .` — вход
CI, гоняет те же три команды.

## Сводка

`packages/web` соответствует профилю `web`: слои и баррели на месте, `composition/` собирает
`composeApp(config)`, линтер границ / имён / пакетов зелёный, юс-кейсы — классы с единственным
`execute` и тестом рядом, `import.meta.env` читается один раз в `src/config.ts`, тексты — в
`en.localization.json`. Нарушения в web единичные и не про слои.

Основной долг — `packages/server`: профиль `service` к нему ещё не применялся, и почти каждая
группа правил там нарушена. Это уже записано как следующая сессия в
`journal/backlog/2026-12-06_playbook-fixes.md`; аудит фиксирует масштаб, а не предлагает чинить
по частям. Второй долг — `packages/lib`: пустой слой `application` и реализация внутри барреля
`infrastructure`. Документация отстала от кода: README и корневой `CLAUDE.md` описывают API и
структуру, которых нет.

Не проверялось: ручной прогон UI после распила store (`journal/diary/2026-12-06_playbook-fixes-web.md`
— «в браузере UI не проверялся»). Unit-тесты `Session` не покрывают, поэтому «web соответствует»
ниже — про код, а не про поведение в браузере.

## Нарушения

| Правило | Где | Что не так | Категория |
|---|---|---|---|
| arch-uc-08 | `packages/web/src/application/use-cases/layers/rename-layer.use-case.ts:4` | чистый помощник `layerName` объявлен в файле юс-кейса, а не в `application/shared/*.util.ts`; его импортирует и компонент (`layers-node.component.svelte:7`) | безопасно |
| arch-rel-05 | `packages/web/src/infrastructure/adapters/http-image-upload.adapter.ts:12`; `ws-render-socket.adapter.ts:78` | у внешнего вызова нет таймаута: `fetch` без `AbortSignal`, запрос рендера — без срока. Если сервер не ответит и не закроет сокет, `rendering` (`render.store.svelte.ts:32`) и UI-лок (`:42`) остаются навсегда | рискованно |
| arch-bnd-04 | `packages/lib/infrastructure/index.ts:11-43` | баррель слоя содержит реализацию: `imageFileToRawData` / `rawDataToImageFile` объявлены в `index.ts` вместе с реэкспортами | безопасно |
| arch-nam-05 | `packages/lib/infrastructure/index.ts:17-43` против `image-codec.ts:22-52` | одна ответственность размазана на два модуля: `decodePixels`/`encodePng` (буфер) и файловые обёртки дублируют ту же работу с `canvas` | рискованно |
| arch-bnd-02 | `packages/lib/application/toast.ts`, `packages/lib/application/index.ts` | слой без собственности: `export {}` + комментарий-план, нет импортов, `main.ts` его не экспортирует | обсуждаемое |
| arch-nam-01 | `packages/lib/**`, `packages/contract/src/**`, `packages/toasts/src/**` | имена без скоупа (`maskers.ts`, `composers.ts`, `graph.ts`, `validate.ts`, `graph.ts` у тоста); правило `Applies to: all` с закрытым списком скоупов, но проверка есть только в web | пробел правила |
| arch-bnd-05 | `packages/server/src/index.ts:15` | композиция в entrypoint: `createServer({...})` собирается на месте, `composition/` нет, `loadUpload` вкручивается в `render-queue` извне | рискованно |
| arch-bnd-04, nam-04 | `packages/server/src/infrastructure/presentation/ws.ts:9-10`, `infrastructure/workers/render-worker.ts:3-4`, `application/` | баррелей слоёв нет, импорт между слоями глубоким относительным путём (`../../application/run-graph`) | рискованно |
| arch-bnd-03 | `packages/server/src/application/render.ts:2`, `application/render-animation.ts:4,74` | `application` не чист от I/O: импортирует `encodePng` из lib (canvas) для кодирования png и знает файловые пути (`node:path`, `join(framesDir, …)`), передавая путь порту `RenderFrameTo` | рискованно |
| arch-uc-01 | `packages/server/src/application/render.ts:6`, `application/render-animation.ts:55` | юс-кейсы — функции (`render`, `renderAnimation`), а не классы с `execute` | рискованно |
| arch-nam-01, nam-02 | `packages/server/src/application/render.ts`, `infrastructure/repository/*.ts`; `packages/server/tests/degas.test.ts`, `prod.test.ts` | имена без скоупа, `repository/` вместо `repositories/`, интеграционные тесты не повторяют имя проверяемого файла | рискованно |
| arch-rel-01 | `packages/server/src/index.ts:6-13` | конфиг читается инлайн в entrypoint без схемы; `PORT` не валидируется — опечатка даёт `NaN` | рискованно |
| arch-rel-02 | `packages/server/src/infrastructure/presentation/server.ts:39-43`, `src/index.ts:31` | логгера нет, `console.log` / `console.error` вразброс, redaction нет | рискованно |
| arch-rel-03 | `packages/server/src/index.ts` | нет `unhandledRejection` / `uncaughtException` | рискованно |
| arch-rel-08 | `packages/server/src/infrastructure/presentation/server.ts:53` | `/healthz` — константа `ok`: живость event loop не проверяется, зависший процесс выглядит живым | рискованно |
| arch-doc-01 | `README.md:52-75` | пример lib использует снятый API: `mask`, `applyEffect`, `setTransform`, `setOpacity`; с 01.11 у `Layer` плоские методы (`selectBright`, `blur`, `move`, …) | безопасно |
| arch-doc-01 | `README.md:9` | «1.0 planned for 28.11» — релиз перенесён на 07.12 (`journal/planning.md`) | безопасно |
| arch-doc-01 | `CLAUDE.md:34` | «No linting tools are configured» — lint есть: `packages/web/eslint.config.js`, `bun run lint` в Dockerfile `test` и CI | безопасно |
| arch-doc-01 | `CLAUDE.md:51` | «target structure … `journal/backlog/sprints/sprint-1.spec.md` (the spec wins over this file)» — спека спринта 1 описывает `web/src/session.svelte.ts`, `src/socket.ts`, `src/nodes/`, `server/src/run-graph.ts`; ни одного из путей нет | безопасно |
| arch-doc-01 | `docs/specs/segmentation.spec.ts:1` | файл `.spec.ts` из одного комментария-заглушки, кода в нём нет | безопасно |
| arch-doc-01 | `docs/specs/lib.spec.md:7-40` | описывает как структуру проекта то, чего нет: `lib/infrastructure/ffi/*`, `lib-native/src/*.zig`; это план переезда, а не текущее устройство | обсуждаемое |
| arch-doc-04 | корень репозитория | версия и профиль есть только у `packages/web`; профиль `lib` и `service` нигде не записан, корневого `AGENTS.md` нет | обсуждаемое |

## Обсуждаемые

- **Сервер** (9 строк таблицы) — не «чинить по мелочи», а одна сессия по `docs/adoption.md`:
  `config.ts`, `logger.ts`, `main.ts`, `domain/`, классы-юс-кейсы с `execute`, порты и адаптеры,
  репозитории, `composition/`, баррели слоёв. Первая проверка профиля `service` на другой природе
  кода — каждое трение должно стать правкой правила. Уже записано:
  `journal/backlog/2026-12-06_playbook-fixes.md`, планирование плейбука.
- **Таймаут внешнего вызова в web** (`rel-05`). Рендер честно длится секунды и минуты, поэтому
  фиксированный таймаут — неверное лекарство. Реальное правило — «UI не остаётся в вечном
  ожидании»: срок на загрузку картинки (там он короткий), отмена запроса при повторном рендере,
  явное состояние «сервер не ответил» по истечении N. Предложение по правилу — ниже.
- **`packages/lib/application`** — заглушка `Toast` описана в
  `journal/backlog/2026-10-06_render-boundary.md` как планируемый шов. По `bnd-02` пустого слоя быть
  не должно; по существу — либо удалить слой и оставить шов в бэклоге, либо записать его в
  `AGENTS.md` как осознанное отступление. Решает владелец, аудит не удаляет.
- **Слияние кодеков lib** — `image-codec.ts` и файловые обёртки в `index.ts` делают одно и тоже
  через `canvas`. Слить — это правка алгоритма декода со `scale`, проверять её надо golden-хэшами
  (`packages/lib/tests/__snapshots__/`), поэтому не «безопасно». Сначала вынести (безопасно),
  слияние — отдельным заходом.
- **`docs/specs/lib.spec.md`** — пересказывает план переезда на Zig/Skia в утвердительном
  наклонении; читатель поверит, что `ffi/native.ts` существует. Бэклог уже держит те же решения
  (`2026-08-31_final-render-export-stack-architecture.md`,
  `2026-10-06_native-backend-zig-skia-migration.md`). Предложение: оставить в спеке «почему», а
  дерево будущих путей пометить как план, либо перенести в бэклог и удалить спеку.
- **`docs/specs/domain.spec.ts`** — 181 строка сигнатур с пустыми телами. Решения (единицы,
  «channel — не маска», `Math.random`) в комментариях ценные, дубль сигнатур — нет: это
  противоречит `doc-01` («документация объясняет решение, а не пересказывает код»). Резать — только
  с сохранением комментариев-решений.
- **`editor.store.svelte.ts` — 406 строк** после распила (было 1095). По `nam-05` порог «около 400»
  — повод проверить роли, а не нарушение: файл — фасад и wiring, одна роль. Оставляем.
- **`crypto.randomUUID()` в `application`** — пять юс-кейсов, из них четыре через параметр с
  дефолтом, `create-node.use-case.ts:12` — напрямую. Недетерминизм формально попадает под `tst-03`,
  но на id тесты не смотрят; `bnd-03` про Web-глобалы молчит. См. предложение по правилу.

## Предложения по плейбуку

Формулировки ниже сверены с веткой `fix/rules-review-2026-12-06` (не с тегом `v1.0.0`); пункты 1, 4
и 5 родились из этого аудита, 2 и 3 — из существующих тестов и кода проекта.

1. **nam-01 — список скоупов web-специфичен, а `Applies to: all`.** Доказательство: эталон
   профиля `lib` — сам `xtc-toaster/packages/lib`, где `maskers.ts`, `composers.ts`, `types.ts`
   живут без скоупов; `contract` и `toasts` так же. Проверка (`check-file`) есть только в web, то
   есть правило уже обещает больше, чем проверяет. Предлагается: `Applies to: web, service` и
   отдельная строка в профиле `lib` — «файл называется по роли, скоуп не обязателен, проверка —
   review». `minor`.
2. **nam-02 — исключение для `tests/` слишком узкое.** Доказательство:
   `packages/lib/tests/filters.visual.test.ts`, `infrastructure.test.ts`,
   `packages/server/tests/degas.test.ts`, `prod.test.ts` — граница проверки не сводится к одному
   файлу. Предлагается: в `tests/` имя — `<граница|тема>.test.ts`, повтор имени файла обязателен
   только для unit рядом с кодом. `patch`.
3. **rel-05 — «у внешнего вызова есть таймаут» неверно для долгого рендера.** Доказательство:
   `ws-render-socket.adapter.ts` + `render.store.svelte.ts` (лок висит, пока сервер молчит).
   Предлагается: «внешний вызов не оставляет UI в вечном ожидании: таймаут, отмена или явное
   состояние недоступности; для длинной операции — прогресс, а не фиксированный срок». `minor`.
4. **doc-01 — спеки закрытых спринтов.** Правило говорит «устаревший спек удаляется», но
   `journal/backlog/sprints/sprint-1..7` — история, и удалять её нельзя. Доказательство: корневой `CLAUDE.md`
   до сих пор отправляет читателя в `sprint-1.spec.md` как в текущую структуру. Предлагается
   исключение: `journal/backlog/sprints/*` — история, источником истины не являются; живые документы
   ссылаются на код и `AGENTS.md`. `patch`.
5. **bnd-03 — платформенные глобалы.** Правило перечисляет `node:*` / `Bun.*`, но молчит про Web
   API (`crypto`, `Date`, `performance`), которые тоже недетерминизм и платформа. Доказательство:
   `crypto.randomUUID()` в пяти юс-кейсах web. Предлагается: «в `application` платформенный глобал
   допустим, только если он чист и передан параметром с дефолтом; id и время — параметр». `minor`.

## Отступления и дрейф версии

- `packages/web/AGENTS.md`: плейбук v1.0.0, профиль `web`, «отступлений нет» — подтверждается
  проверками. Записанные там решения (store держит историю и сокет как UI-состояние; `application`
  компонует модули без барреля) совпадают с исключениями `nam-04`, а не расходятся с правилами.
- **Дрейф: проект записывает v1.0.0, аудит шёл по ветке `fix/rules-review-2026-12-06`** (18 коммитов
  после тега, `HEAD 4ec4f38`). Различия, которые касаются находок: `nam-01` переписан (список
  скоупов, суффиксы `.test` / `.svelte`, исключения `main.ts`, `config.ts`, `logger.ts`,
  `.localization.json`); добавлены `bnd-08` (слой `entrypoints`) и `rel-09` (ошибки UI, `proposed`);
  `txt-01` переписан на файл на локаль; `sta-03` сужен до `web`; уточнены `uc-04`, `uc-07`, `uc-08`.
  Находки по `nam-01` и `nam-02` опираются на формулировку ветки; на теге `nam-01` строже по составу
  правил и мягче по исключениям, выводы от этого не меняются.
- `CHANGELOG.md` в плейбуке нет (release notes — у semantic-release на GitHub), поэтому различия
  между тегом и веткой читаются по `git log v1.0.0..HEAD`.
- Отступления без записи: профиль `lib`/`service`, пустой `application` у lib, отставание docs.

## Открытые вопросы

- Какой профиль у `contract` и `toasts` и где он записывается — предложение: `lib` для обоих,
  запись в `packages/<pkg>/AGENTS.md` (или один корневой `AGENTS.md` с таблицей пакетов).
- Удалять ли `packages/lib/application` или записать как отступление до переезда на нативный бэк.
- Переименовывать ли `packages/server/tests/degas.test.ts` / `prod.test.ts` в
  `toast-1-pipeline.test.ts` / `container.test.ts` — вместе с рефакторингом сервера, не раньше.
- TTL/таймаут рендера — какое значение считать «сервер не ответил» и показывать ли его в UI
  (`rel-09` пока `proposed`, канала ошибок нет).

---

Закрыто в этой же сессии: `7aaa0dd` (баррель lib), `e08764e` (`layerName`), `93f892a` (README,
CLAUDE.md, заглушка segmentation). Остальное — «Обсуждаемые» и предложения плейбуку, в задание не
входило.