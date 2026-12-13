# Аудит архитектуры — xtc-toaster, 07.12.2026

Плейбук: **v1.3.1** (`iwwwanow/architecture`, тег `v1.3.1`; во время аудита правила поправили
только пути эталонов — `4e32817`). Проект записывает v1.3.1 в `packages/web/AGENTS.md` и
`packages/server/AGENTS.md` — дрейфа версии нет. Снимок: ветка `feat/eslint-config`, `HEAD 166675c`
(рядом с аудитом подняли `@iwwwanow/eslint-config` до 1.3.1; дерево чистое).

Проверки: `bun run typecheck` — 0 ошибок / 0 предупреждений; `bun run lint` — чисто (web и server);
`bun run test` — 937 pass / 0 fail (lib 190, contract 276, toasts 8, web 331, server 132).
`docker build --target test .` не гонялся: вход CI тот же (typecheck + lint + test), зависимости не
трогали.

## Сводка

`packages/web` остаётся эталоном профиля `web`: слои и баррели на месте, `composition/` собирает
`composeApp(config)` в порядке infra → application → presentation, `entrypoints/main.ts` только
монтирует, `import.meta.env` — один раз в `src/config.ts`, тексты — в `infrastructure/localization/`,
`bind` — только на локальном UI-состоянии. Новых нарушений в web два: нет таймаута у внешних
вызовов (`rel-05`) и отставший `CLAUDE.md` после переезда `presentation` под `infrastructure`.

`packages/server` за сутки сделал шаг к профилю `service` (`166675c`, `4c52dda`, `9e7bb09`): появились
баррели слоёв и суб-областей, `infrastructure/presentation/{handlers,transport}`, `repositories`,
`workers`, service-линтер. Пять групп отступлений записаны в `packages/server/AGENTS.md` с датой и
условием снятия — это уже не нарушения. Остались два незаписанных долга: хранилище и его жизненный
цикл оркестрирует входящий адаптер (нет юс-кейсов и контрактов репозиториев), а пользовательские
тексты сервера живут строкой в `application` и показываются в UI как есть.

`packages/lib`, `contract`, `toasts` — вне учёта: нет `AGENTS.md`, нет профиля и записи отступлений;
долги прежние (пустой `application`, дубли декодера/энкодера, спеки, описывающие несуществующее).

Не проверялось: ручной прогон UI после переезда `presentation` (в браузере никто не открывал);
`Session` unit-тестами не покрыт.

## Нарушения

| Правило | Где | Что не так | Категория |
|---|---|---|---|
| arch-uc-05, arch-uc-07 | `packages/server/src/infrastructure/presentation/transport/ws.transport.ts:50-68`, `transport/server.transport.ts:36-47`, `handlers/upload.handler.ts:30`, `infrastructure/repositories/*.ts` | жизненным циклом хранилища оркестрирует входящий адаптер: транспорт создаёт и удаляет кадры анимации, чистит uploads по TTL на старте и по таймеру, хендлер сохраняет файл по квоте. `application/repositories/` нет, юс-кейсов `save-upload` / `export-animation` / `cleanup-uploads` нет — по `uc-05` это ни репозиторий (нет вызывающего в `application`), ни `store` одного адаптера | рискованно |
| arch-bnd-03, arch-uc-07 | `packages/server/src/application/use-cases/render-animation.use-case.ts:13,77-78` | `application` импортирует из lib `assembleGifFromFrames` / `assembleMp4FromFrames` — это ffmpeg-процесс и файлы, а не «рендер и кодирование png», которыми записано отступление `bnd-03` (`packages/server/AGENTS.md:8`). Артефакт стадии (файл клипа) собирается мимо порта | рискованно |
| arch-txt-01 | `packages/server/src/application/shared/run-graph.util.ts:60,61,64,105,107`; `application/use-cases/render-animation.use-case.ts:63,67`; `packages/contract/src/messages.ts:38-42` (`message: z.string()`); `packages/web/src/infrastructure/presentation/components/nodes/output-node.component.svelte:26` | пользовательские тексты хранятся в `application` строкой и показываются как есть; контракт ошибки — не `{ key, params }`. `packages/web/AGENTS.md:119` фиксирует это как решение, но отступлением в `AGENTS.md` не оформлено | рискованно |
| arch-rel-05 | `packages/web/src/infrastructure/adapters/http-image-upload.adapter.ts:13`, `infrastructure/adapters/ws-render-socket.adapter.ts:78-81` | у `fetch` нет таймаута; у запроса рендера нет срока — если сервер принял сообщение и молчит, `rendering` и `locked` (`infrastructure/presentation/state/render.store.svelte.ts:42`) остаются навсегда. Поднято 06.12, не закрыто | рискованно |
| arch-doc-01 | `CLAUDE.md:14,34,47`; `README.md:49` | lint описан как «только web» (server тоже линтится); web-структура — `presentation/` и «`infrastructure/repositories/` (toast file, render socket, image upload, file download)», хотя presentation/localization переехали под `infrastructure`, а сокет, upload и download — `infrastructure/adapters/`; README не перечисляет `RENDER_MAX_LAYERS` / `RENDER_MAX_FRAMES` | безопасно |
| arch-doc-04, arch-tst-01 | `packages/lib`, `packages/contract`, `packages/toasts`; корень репозитория | у трёх пакетов нет `AGENTS.md`: ни профиля, ни версии плейбука, ни отступления от `tst-01` (линтера нет, профиля `lib` в `@iwwwanow/eslint-config` нет — это разрешённое исключение, но оно обязано быть записано с датой и условием снятия) | безопасно |
| arch-nam-02 | `packages/lib/tests/helpers.ts:1` | общий код интеграционных тестов лежит в `helpers.ts`; правило разрешает только `tests/harness.ts` | безопасно |
| arch-bnd-02 | `packages/lib/application/index.ts:1`, `packages/lib/application/toast.ts:1-15` | слой без собственности: `export {}` и комментарий-план, никем не импортируется, из `main.ts` не экспортируется | обсуждаемое |
| arch-nam-05 | `packages/lib/infrastructure/image-file.ts:5-30` против `image-codec.ts:24-39` | декод/энкод через `canvas` продублирован: файловые обёртки и буферные `decodePixels` / `encodePng` делают одну работу | обсуждаемое |
| arch-doc-01 | `docs/specs/lib.spec.md:11-38`; `docs/specs/domain.spec.ts:1-181` | спека lib описывает как текущую структуру несуществующие `infrastructure/ffi/*`, `lib-native/src/*`; спека домена — 181 строка сигнатур с пустыми телами, то есть пересказ кода | обсуждаемое |

## Обсуждаемые

- **server: хранилище и юс-кейсы** (первые две строки таблицы). Это не «пять мелких правок», а
  следующая сессия по `journal/backlog/2026-12-06_playbook-fixes.md`: юс-кейсы `save-upload`,
  `export-animation`, `cleanup-uploads`, контракты `application/repositories/*.repository.ts`, порт
  сборки клипа. До неё текущее состояние честнее держать одним записанным отступлением, чем
  править по частям: перенос логики меняет порядок очистки и владение файлами.
- **txt-01 на границе ws** (третья строка). Вариант дешёвый — записать отступление («технические
  сообщения сервера — английский текст, UI показывает как есть»); вариант правильный — `{ key, params }`
  в `RenderErrorMessage` и тексты в `infrastructure/localization/` web. Решение владельца: правка
  контракта тянет сервер, web и тесты.
- **`rel-05` в web.** Фиксированный таймаут на рендер — неверное лекарство: рендер честно длится
  десятки секунд. Нужен не срок, а отсутствие вечного ожидания: срок на загрузку картинки, отмена
  запроса при повторном рендере, явное состояние «сервер не ответил». Предложение по правилу — ниже.
- **`packages/lib/application`** — заглушка `Toast` из `journal/backlog/2026-10-06_render-boundary.md`.
  По `bnd-02` пустого слоя быть не должно: удалить слой (шов остаётся в бэклоге) или записать как
  отступление до переезда на нативный бэк. Решает владелец.
- **Слияние кодеков lib** — `image-file.ts` и `image-codec.ts` дублируют декод/энкод. Слияние меняет
  алгоритм декода со `scale`, проверять надо golden-хэшами (`packages/lib/tests/__snapshots__/`) —
  не «безопасно».
- **`docs/specs/lib.spec.md` / `domain.spec.ts`** — `lib.spec.md` пересказывает план переезда на
  Zig/Skia в утвердительном наклонении; `domain.spec.ts` дублирует сигнатуры. Оставить «почему» и
  убрать дерево/сигнатуры — решение по документации, а не механическая правка.
- **`bnd-08` против профиля web.** Правило запрещает логику в `entrypoints/`, профиль перечисляет
  `debug` в том же слое, а `packages/web/src/entrypoints/debug.entrypoint.ts:9-36` делает fetch и
  двигает `Session`. Это не долг проекта, пока правило и профиль расходятся; чинить надо правило.
- **`packages/web/src/.../nodes/animation-node.component.svelte` — 559 строк.** Порог `nam-05` —
  «повод проверить роли», а не нарушение; но файл стоит перечитать: таймлайн, дорожки и рендер ноды
  могут оказаться тремя ролями.

## Предложения по плейбуку

1. **`@iwwwanow/eslint-config` / web: `presentation` всё ещё верхний слой.**
   `packages/eslint-config/src/web.js:9` держит `presentation` в `LAYERS`, элементы строятся как
   `src/${type}`. После переезда контура (`bnd-01`, `bnd-02`) presentation живёт в
   `src/infrastructure/presentation`, поэтому политика «presentation → application» не срабатывает
   ни разу, а `presentation` → `adapters` пройдёт линтер. `Enforced by` у `bnd-01` / `nam-04` снова
   обещает больше, чем проверяется. Предлагается: либо описать суб-области `infrastructure`
   элементами (`infrastructure/presentation`, `.../adapters`, `.../workers`, `.../localization`,
   `.../shared`) и разрешить `presentation → localization` + `application`, либо убрать
   несуществующий элемент и оставить суб-области на `review`. `minor`.
2. **`nam-01 — Applies to: all` при закрытом списке скоупов.** Доказательство: `packages/lib`
   называет файлы по роли (`domain/services/maskers.ts`, `infrastructure/image-codec.ts`),
   `contract` — `validate.ts`, `graph.ts`, `toasts` — `graph.ts` тоста; эталон `lib` — сам
   `xtc-toaster/packages/lib`. Проверка (`check-file`) есть только в web и service. Поднято 06.12,
   не закрыто. Предлагается: `Applies to: web, service`, а в профиле `lib` — «файл называется по
   роли, скоуп не обязателен, проверка — review». `minor`.
3. **`nam-02 — имя теста повторяет проверяемый файл` слишком узкое для `tests/`.** Доказательство:
   `packages/server/tests/degas.test.ts` (пайплайн тоста-1), `prod.test.ts` (прод-обвязка),
   `packages/lib/tests/filters.visual.test.ts`; общий код — `packages/lib/tests/helpers.ts` и
   `packages/server/tests/fixtures/*`, а правило разрешает только `tests/harness.ts`. Предлагается:
   в `tests/` имя — `<граница|тема>.test.ts`; общий помощник — `tests/harness.ts` или
   `*.helper.ts`, а не единственное фиксированное имя. `patch`.
4. **`rel-05 — у внешнего вызова есть таймаут` неверно для долгого рендера.** Доказательство:
   `ws-render-socket.adapter.ts` + `render.store.svelte.ts` (лок висит, пока сервер молчит).
   Поднято 06.12, не закрыто. Предлагается: «внешний вызов не оставляет UI в вечном ожидании:
   таймаут, отмена или явное состояние недоступности; для длинной операции — прогресс, а не
   фиксированный срок». `minor`.
5. **`bnd-03 — платформенные глобалы.** Правило перечисляет `node:*` / `Bun.*`, но молчит про Web
   API. Доказательство: `packages/web/src/application/use-cases/graph/create-node.use-case.ts:12` —
   `crypto.randomUUID()` напрямую, ещё четыре юс-кейса — через параметр с дефолтом. Предлагается:
   «платформенный глобал в `application` допустим, только если он чист и передан параметром с
   дефолтом; id и время — параметр». `minor`. Поднято 06.12.
6. **`doc-01` / `doc-02` и `journal/backlog/sprints/`.** Правило требует удалять устаревший спек, но спеки
   спринтов — история; `sprint-5.diagram.d2` — 21 узел при лимите ~12. Предлагается исключение:
   `journal/backlog/sprints/*` — история, источником истины не являются, лимит узлов к ним не применяется.
   `patch`. Поднято 06.12 (doc-01).
7. **`bnd-08` против профиля `web`.** `bnd-08`: «логики в `entrypoints/` нет»; профиль web:
   `entrypoints/` — «монтирование страницы, debug»; проект: `debug.entrypoint.ts` делает fetch и
   двигает `Session`. Предлагается: разрешить отладочный вход как последний шаг композиции
   (module в `composition/` или хук в `infrastructure/presentation`), либо явно вынести `debug` из
   `entrypoints/`. `patch`.
8. **`txt-01` для service: у текста ошибки нет кода.** Правило обещает `{ key, params }`, но
   `RenderErrorMessageSchema` несёт `message: string`, и web показывает его как есть. Нужен либо
   реестр кодов ошибок в контракте (и `t` на стороне web), либо записанное исключение для
   технических сообщений сервера. Решение до правки правила — отступление в проекте. `proposed`.

## Отступления и дрейф версии

- `packages/web/AGENTS.md:4` — плейбук v1.3.1, профиль `web`, «отступлений нет»; проверяется
  линтером и тестами. Директория `presentation` теперь под `infrastructure` — совпадает с
  профилем и `bnd-01`.
- `packages/server/AGENTS.md` — плейбук v1.3.1, профиль `service`. Записаны `bnd-03`,
  `bnd-05`/`bnd-08`, `uc-01`, `rel-01`, `rel-02`/`rel-03`/`rel-08`; у каждого есть причина, дата
  (2026-12-07) и условие снятия — `process.md` соблюдён. Два пробела: `bnd-03` не покрывает сборку
  gif/mp4 через ffmpeg, `txt-01` не записан вовсе (см. таблицу).
- `packages/lib`, `packages/contract`, `packages/toasts` — записи нет; профиль `lib` нигде не
  зафиксирован, раскладка пакета в корне (без `src/`) в `docs/profiles/lib.md` сама помечена долгом.
- **Дрейф:** правил между v1.3.0 и v1.3.1 нет — только пути эталонов (`state`, `nam-03`, `nam-05`,
  `txt-01`, профиль web) на `infrastructure/...`; на находки не влияет. В `journal/planning.md`
  плейбука пункт «перенести `presentation` и `localization` под `infrastructure`» ещё открыт, хотя
  проект сделал это в `9e7bb09`.
- Во время аудита проект поднял `@iwwwanow/eslint-config` до 1.3.1 (`166675c`); правила те же.

## Открытые вопросы

- `packages/lib/application`: удалить заглушку или записать отступлением до нативного бэка.
- Сливать ли `image-file.ts` и `image-codec.ts` — и в каком заходе (сначала вынос, потом golden).
- Сервер: одна сессия целиком по `docs/adoption.md` или по одному срезу (хранилище → юс-кейсы →
  тексты)?
- Какое значение считать «сервер не ответил» в web и показывать ли его состоянием, а не ошибкой.
- Нужен ли `src/` у `packages/lib` сейчас или ждать решения плейбука о дереве профиля.
