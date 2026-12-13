# Аудит архитектуры — xtc-toaster, web / service / lib, 12.12.2026

> **Обновление 13.12 — после волн A, B и D.** Плейбук — **v1.10.0**, пин
> `@iwwwanow/eslint-config` — **1.12.0** в `packages/web` / `packages/server` (ветка
> `chore/release-1.0`, `14079a2`; в `master` — 1.11.0). Снимок ниже — **v1.9.0** на `e8169be`, это
> история, а не текущий долг. Что закрыто после снимка:
>
> - `arch-tst-03` — `colorNoise` / `Layer.colorNoise` требуют обязательный `random`, `Math.random`
>   остался только в `LibRenderAdapter` (задача 3 волны B);
> - `arch-nam-02` — `packages/lib/tests/harness.ts` (задача 3);
> - `arch-nam-07` — семь компонентов на хуки, `slider` и `actions-panel` включительно (задача 4);
> - `arch-bnd-08` — отладочный сценарий в `composition/debug.module.ts`, правило и профиль сошлись
>   (задача 4);
> - `arch-doc-01` — `README.md` без даты релиза, `planning.md` под факты (фаза 1 задачи 5);
> - `arch-nam-04`, `arch-rel-05`, ребро `workers → repositories` — закрыты правилами 1.10.0 / 1.8.1;
> - `applicationPackages` с подпутями workspace-пакетов — 1.11.0, полностью — `closedApplicationPackages`
>   в 1.12.0; в сервере `@xtc-toaster/lib` объявлен закрытым для `application` (`14079a2`);
> - `rel-08` / `/healthz` — heartbeat главного потока и `HEALTH_MAX_LAG_MS` (задача 2);
> - предложения по плейбуку 1, 4 (`uc-02`, `errorText`) — приняты в 1.11.0; 2, 3, 6 — уже были закрыты.
>
> Осталось открытым: спеки `docs/specs/` (`doc-01`, решение владельца) и ручной прогон UI — он в
> программе релиза, а не здесь.

Плейбук: **v1.9.0** (`iwwwanow/architecture`, тег `v1.9.0`, 12.12). До аудита версия дублировалась по пакетам и
разошлась: `packages/web/AGENTS.md` — v1.8.1, `packages/server/AGENTS.md` — v1.5.0. По решению владельца 12.12
версия теперь одна — в корневом `AGENTS.md`; пакеты держат только профиль и отступления. Пин
`@iwwwanow/eslint-config` 1.9.0 в web и server совпадает с плейбуком. Снимок: ветка `refactor/web-cleanup`,
`HEAD e8169be`; в рабочем дереве — незакоммиченная правка server (top-level `import type`, tsconfig-алиасы,
`framesTtlMs` в cleanup), она учтена в фактах и не трогалась.

Проверки на рабочем дереве: `bun run typecheck` — 0 ошибок / 0 предупреждений; `bun run lint` — чисто (web и
server); `bun run test` — 977 pass / 0 fail (lib 190, contract 278, toasts 8, web 354, server 147).
`docker build --target test .` не гонялся: вход CI тот же (typecheck + lint + test), зависимости не менялись.

## Сводка

`packages/web` остаётся эталоном профиля `web`: слои и баррели на месте, `composition/` собирает `composeApp(config)`
в порядке infra → application → presentation, `entrypoints/main.ts` только монтирует, `import.meta.env` — один раз в
`src/config.ts`, тексты — в `infrastructure/localization/`, `bind` — на локальном UI-состоянии, `rel-05` закрыт
(таймаут upload, дедлайн тишины у рендера и экспорта). Незаписанных долгов два: `bnd-08` (отладочный сценарий во
входе, правило и профиль расходятся — тянется с 06.12) и `nam-07` (часть компонентов держит поведение в разметке;
владелец 08.12 сознательно отложил `actions-panel` и `animation-channels`).

`packages/server` прошёл рефакторинг под `service`: юс-кейсы, контракты репозиториев, порт сборки клипа, баррели
суб-областей. Пять отступлений записаны с датой и условием снятия — это не нарушения. Всё остальное по профилю
чисто, новых нарушений нет.

`packages/lib`, `contract`, `toasts` — профиль `lib` и отступление `tst-01` (линтера нет) записаны в корневом
`AGENTS.md`; своих отступлений у пакетов нет. Открыто: `Math.random` в домене не изолирован (`tst-03`), общий код
тестов назван не по правилу `nam-02`.

Не проверялось: ручной прогон UI в браузере (drag, reconnect, таймлайн), поведение под нагрузкой, сборка прод-образа
из текущего дерева; `Session` unit-тестами не покрыт.

## Нарушения

| Правило | Где | Что не так | Категория |
|---|---|---|---|
| arch-tst-03 | `packages/lib/domain/services/effects.ts:23`, `domain/entities/layer.ts:84-86` | `colorNoise` использует `Math.random` без порта и без явного параметра: вызов из теста недетерминирован. Известный долг (`journal/backlog/2026-10-06_lib-tech-debt.md`), но не записан отступлением | рискованно |
| arch-doc-04, arch-tst-01 | `packages/lib`, `packages/contract`, `packages/toasts`; корневой `AGENTS.md` | версия, профиль `lib` и отсутствие линтера записаны в корневой `AGENTS.md` вместо трёх пакетных файлов. Закрыто 12.12 после аудита | безопасно — закрыто |
| arch-doc-04 | `packages/web/AGENTS.md:3`, `packages/server/AGENTS.md:3` | каждый пакет повторял версию плейбука и расходился с текущей (web — v1.8.1, server — v1.5.0). Закрыто 12.12: версия одна, в корневом `AGENTS.md`, пакеты держат только профиль и отступления | безопасно — закрыто |
| arch-nam-02 | `packages/lib/tests/helpers.ts:1` | общий код интеграционных тестов назван `helpers.ts`; правило разрешает `tests/harness.ts` или `<name>.helper.ts` | безопасно |
| arch-nam-02, arch-nam-01 | `packages/web/tests/config.test.ts:1-29` | unit-тест `src/config.ts` лежит в `tests/`; `nam-01` прямо кладёт `config.test.ts` в корень `src` | безопасно |
| arch-bnd-08 | `packages/web/src/entrypoints/debug.entrypoint.ts:9-36` | во входе живёт отладочный сценарий: `fetch`, `File`, `session.importToast` / `upload`, `restartHistory`. `bnd-08` и профиль web требуют `composition/debug.module.ts`, `web/AGENTS.md:4` фиксирует «отступлений нет» | правило/профиль расходятся — обсуждаемое |
| arch-nam-07 | `components/panels/actions-panel.component.svelte:2-63`; `components/nodes/animation/animation-channels.component.svelte:1-74`, `animation-key-settings.component.svelte:1-68`, `animation-transport.component.svelte:1-46`; `components/controls/slider.component.svelte:1-96`; `components/panels/selection-toolbar-panel.component.svelte:2-37`, `node-menu-panel.component.svelte:2-36` | в разметке живёт поведение: юс-кейсы в компоненте, drag, таймеры, парсинг полей; пары `*.hook.svelte.ts` нет. `editor` и `animation-timeline` переведены, остальные отложены решением владельца 08.12 (`journal/plans/2026-12-08_web-architecture-cleanup.md`, фаза 6) | рискованно |
| arch-doc-01 | `README.md:9` | «1.0 planned for 07.12» устарел: план перенесён (`journal/planning.md:9-18`) | безопасно |
| arch-doc-01 | `docs/specs/lib.spec.md:1-60`, `docs/specs/domain.spec.ts:1-181`; ссылки `AGENTS.md:105`, `README.md:79`, `packages/lib/domain/index.ts:2` | `lib.spec.md` описывает как текущую несуществующую структуру (`ffi/`, `lib-native/`, `application/toast.ts`); `domain.spec.ts` — 181 строка сигнатур с пустыми телами, то есть пересказ кода | обсуждаемое (решение владельца) |

## Обсуждаемые

- **`bnd-08` и отладочный вход.** Перенести `applyDebug` в `composition/` нельзя без нарушения `bnd-05`: модуль
  сборки — чистая функция без side effects, а debug делает I/O и трогает `location`. Варианты: (а) исключение в
  `bnd-08` для `entrypoints/debug.entrypoint.ts`; (б) `composition/debug.module.ts` + вызов из входа
  (`bnd-08` уже разрешает `applyDebug` во входе); (в) переезд сценария в `infrastructure/presentation/hooks`.
  Решает владелец; пока долг не записан, хотя `web/AGENTS.md` говорит «отступлений нет».
- **`nam-07` в компонентах.** Рефакторинг трогает поведение и разметку (pointer capture в слайдере, armed-кнопка,
  drop/парсинг в actions-panel) — поэтому не «безопасно». Отложенные компоненты стоит либо довести до пары
  `*.hook.svelte.ts`, либо записать отступление `nam-07` с датой и условием снятия: сейчас решение живёт только в
  плане сессии, а `AGENTS.md` его не знает.
- **`tst-03` и `Math.random`.** Явный параметр `random: () => number` у `colorNoise` меняет публичный API lib и
  требует прогона golden-хэшей (`packages/lib/tests/__snapshots__/`); решение лучше принимать вместе с нативным
  бэкендом, где шум тоже станет параметром. До тех пор — записанное отступление, а не молчаливый пропуск.
- **Спеки lib.** `lib.spec.md` — план переезда на Zig/Skia в утвердительном наклонении; `domain.spec.ts` — дубль
  сигнатур. По `doc-01` спека удаляется, когда становится неверной, но комментарии-решения (единицы, «channel — не
  маска», `Math.random`) ценны: оставить «почему», дерево будущих путей пометить как план. Решение владельца.
- **Чистые юс-кейсы, созданные на месте.** `add-linked-track.use-case.ts:6`, `move-keys.use-case.ts:4`,
  `param-value.use-case.ts:4`, `export-toast.use-case.ts:5` держат `const x = new XUseCase()` на уровне модуля;
  ещё полтора десятка — в полях конструктора. Буквально `uc-02` говорит про порты, репозитории и помощники, а не
  про юс-кейсы без зависимостей; подменять в них нечего (решение 08.12). Это не нарушение, а пробел правила (ниже).
- **`rel-09` (proposed) — не нарушение.** `from-toast-file.use-case.ts:24-25` пишет `console.error`: ошибка
  пользователю показывается ключом, детали — в консоль. Рекомендация правила — один канал; уведомление о неудачном
  рендере уже стоит в `journal/planning.md:26-27`.

## Предложения по плейбуку

1. **`arch-uc-02` — что считать зависимостью.** Правило требует «зависимости приходят в конструктор (порты,
   репозитории, чистые помощники)» и не говорит про юс-кейс без зависимостей. Доказательство:
   `xtc-toaster/packages/web/src/application/use-cases/animation/add-linked-track.use-case.ts:6`,
   `.../editor/export-toast.use-case.ts:5` — модульные `new` без адаптеров и состояния. Предлагаемая формулировка:
   «Порты и репозитории — только конструктором; юс-кейс без зависимостей можно создать на месте — подменять в нём
   нечего». `patch`.
2. **`arch-nam-04` — алиасы не свойство профиля.** ~~Правило утверждает: «В `service` алиасов нет, там баррель слоя —
   обычный путь»~~. **Закрыто в 1.10.0:** правило требует алиасы `service/*`; запись отступлением больше не нужна.
3. **Профиль `service` — пропущено ребро `workers → repositories`.** ~~Профиль перечисляет направления суб-областей и
   говорит «остальные соседи друг друга не видят»~~. **Закрыто в 1.8.1:** ребро есть в конфиге и профиле.
4. **`arch-txt-02` — эталон про `errorText`.** Правило называет `errorText` частью
   `infrastructure/localization/`, а решение владельца 08.12 держит его в
   `packages/web/src/infrastructure/presentation/utils/error-text.util.ts:8-10` (рендер всё равно через `t`).
   Предлагается: в правиле оставить требование «текст рендерит `t`», помощник-обёртку разрешить в
   `presentation/utils`. `patch`.
5. **`arch-bnd-08` против профиля `web`** (с 06.12). Правило запрещает логику во `entrypoints/`, профиль перечисляет
   отладочный вход в том же слое, а проект делает в нём `fetch`. Нужен один источник: либо исключение в правиле,
   либо правило для `composition/debug.module.ts` без I/O. `minor`.
6. **`arch-doc-04` / `process.md` — версия один раз на репозиторий.** Правило говорит «проект указывает версию и
   профиль в своём `AGENTS.md`»; в монорепо с тремя профилями это дало три копии версии, и две разошлись
   (`packages/web/AGENTS.md` — v1.8.1, `packages/server/AGENTS.md` — v1.5.0 при текущей v1.9.0). Предлагается:
   версия плейбука — одна на репозиторий, в корневом `AGENTS.md`; пакет записывает только профиль и отступления.
   `patch`.

## Отступления и дрейф версии

- **Версия плейбука — одна на репозиторий.** Решение владельца 12.12: она записана в корневом `AGENTS.md`
  (v1.9.0) вместе с профилями пакетов и пин `@iwwwanow/eslint-config`; `packages/web/AGENTS.md` и
  `packages/server/AGENTS.md` версию больше не повторяют (было v1.8.1 и v1.5.0 — расхождение с текущей).
  Корневой `AGENTS.md` — единственный файл инструкций, `CLAUDE.md` — стаб с `@AGENTS.md`, как в
  `kanalveschaniya` и `iwwwanow_architecture`.
- **`packages/server/AGENTS.md`** — профиль `service`, пять отступлений: `nam-04` (алиасы; добавлено условие
  снятия), `bnd-03`, `bnd-05`/`bnd-08`, `rel-01`, `rel-02`/`rel-03`/`rel-08` — у всех причина, дата и условие
  снятия. Новых нарушений от правил 1.6.0–1.9.0 нет: суб-области и рёбра service держит линтер 1.9.0, реестр
  сообщений переехал в контракт раньше.
- **`lib` / `contract` / `toasts`** — профиль `lib` и отступление `tst-01` (нет линтера) записаны в корневом
  `AGENTS.md`; своих отступлений у пакетов нет.
- Что изменилось в плейбуке 1.6.0 → 1.9.0: `1.6.0` — суб-области `infrastructure` как границы (`service`),
  `1.7.0` — типы конфига, `1.8.0` — реестр сообщений в `application/localization` и `nam-06`/`nam-07`,
  `1.8.1` — рёбра service, `1.9.0` — стиль `import type` в конфиге. Правил, которые добавили бы проекту нарушения
  сверх таблицы, нет.

## Открытые вопросы

- `bnd-08`: править правило (исключение для отладочного входа) или проект (сценарий в `composition/`)?
- `nam-07`: довести отложенные компоненты до хуков или записать отступление на срок до следующей ревизии web?
- `tst-03`/lib: параметр `random` сейчас или отступление до нативного бэкенда?
- `docs/specs/`: удалить сигнатуры и оставить решения или перенести план в `journal/backlog/`?
- Долг `rel-08`: `/healthz` — константа (`bun-server.transport.ts:37`), записан как отступление; нужен ли heartbeat
  до релиза 1.0?
- Проверить, что `boundaries` действительно ловит глубокий алиасный путь `server/application/...`: в записи
  `nam-04` это оставлено на ревью, но конфиг service резолвит tsconfig-пути — факт не проверен.
