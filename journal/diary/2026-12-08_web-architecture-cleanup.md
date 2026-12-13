# 2026-12-08 — ревизия web: mapper, план, локализация

Сессия из двух частей: закончили mapper-рефакторинг и разобрали ручную ревизию web. Кода по
ревизии ещё не писали — согласовали решения, собрали план и прогнали его через независимого
ревьюера. Остальное — следующая сессия.

## Сделано

- Mapper-рефакторинг (`refactor/web-flow-mapper`, не пушен): `flow.mapper.ts` разложен по ролям —
  `mappers/flow.mapper.ts` (`FlowMapper.toFlow` / `toGraph` / `toLevel` / `toEdge` / `toDefinition`),
  `mappers/scope.mapper.ts` (`ScopeMapper.root` / `of`), `shared/layout.util.ts` (`layout`),
  `isFixed` и тип `Level` — в `entities/`. Коммиты `53474a4` и `bcbfdaa` (пин плейбука v1.7.1).
  API через баррель `application` не менялся; правились импорты внутри `application` и тесты.
- Плейбук (`chore/small-fixes`, не пушен): `arch-nam-06` — маппер переводит одну пару форматов,
  класс с публичными статическими методами, приватные статики, алгоритм — в `shared`, предикат —
  в `entities`. Коммит `b068cb8`, `Since: 1.8.0`; индекс перегенерирован.
- Ревизия web: комментарии по `menu-item.entity.ts`, портам, `message.util.ts`, TODO, относительным
  импортам, `editor.component.svelte`, `state/`, `editor.context.ts`, `config.ts` / `main.ts` —
  разобраны в чате, повестка сохранена в `journal/backlog/2026-12-08_web-review-ports-components.md`.
- План: `journal/plans/2026-12-08_web-architecture-cleanup.md` — цель, контекст, решения, шесть фаз,
  риски и открытые вопросы. Независимый ревьюер дал «готов с правками»; правки внесены:
  `bun test` и ожидание в `packages/eslint-config/test/web.test.js:201` добавлены в фазу 2;
  кандидаты фазы 6 исправлены (`animation-timeline` 210, `actions-panel` 189; `animation-node` — 61,
  в бэклоге тоже поправлено); `useEditor` возвращает инстанс класса с `$state`-полями (паттерн
  `RowDrag`), а не object literal; эталон `arch-txt-02` обновляется после переезда
  `kanalveschaniya`; в фазу 4 добавлены `group-selection.use-case.ts` и переезд `kanalveschaniya`;
  ssh-add — в фазу 5; релиз — `feat` / `1.8.0`.

## Решения

- **Порты и репозитории — интерфейсы.** Абстрактные классы ничего не дают: сборка ручная, DI-токенов
  нет, TS структурный — объект-фейк всё равно присваивается, а `extends` ограничивает. Прод-классы
  уже с `implements`; тестовые литералы — по `arch-tst-04`.
- **Локализация.** Ключи и `{ key, params }` — в `application/localization/`, тексты и загрузчик —
  в `infrastructure/localization/`; одинаково для web и service. `kanalveschaniya` переезжает вместе
  с web, эталон `arch-txt-02` — на новый путь после переезда (иначе `check:etalons` упадёт).
- **Импорты.** Межслойный — только через баррель слоя; в web баррель доступен tsconfig-алиасом
  (`web/application`), и импорт идёт через него — и в коде, и в тестах, без отдельного тестового
  исключения. Внутри слоя — относительный; в service алиасов нет, там обычный путь.
- **`state/` не переименовываем**, `config.ts` и `main.ts` остаются на месте, `editor.context.ts` —
  в `state/`. `presentation/utils/` получает `deadline`, `rendered`, `errorText`; константы таймаутов
  уходят в render/export-сторы. Причины — в таблице плана.
- **Editor.** `editor.component.svelte` — разметка; `useEditor(session)` в
  `hooks/editor.hook.svelte.ts` собирает приватные `use-canvas` (arrange + viewport), `use-menu-drop`,
  `use-node-drag`, `use-connections`; пропсы `SvelteFlow` — spread. `use-canvas`, а не `use-arrange`,
  чтобы не путаться с `arrange.hook.ts`.
- **TODO.** Снимаем только `add-track`, `wire.component`, `labels.hook`; `track-param`,
  `add-linked-track`, `move-keys` живут до решения о композиции чистых юс-кейсов (вариант B —
  функции в `application/shared`, рекомендация).
- **Релиз** — `feat`, `1.8.0` вместе с `arch-nam-06`; `patch` из заметки неверен.

## Проверка

- `xtc-toaster`, ветка маппера: `bun run typecheck`, `bun run lint`, `bun run test` — зелёные
  (web 354, server 147, lib и toasts без падений). Ручной прогон UI после рефакторинга не делали:
  API и поведение не менялись, но посмотреть стоит.
- `iwwwanow_architecture`: `bun run check` (51 правило), `bun run check:etalons` (56 путей) — зелёные.
- План: ревью независимым агентом — «готов с правками»; правки внесены, но кодом ещё не проверен.

## Подводные камни

- **Тест конфига пинит `SCOPE_DIRS`.** `packages/eslint-config/test/web.test.js:201` проверяет
  точный путь `*.localization.ts`; правка `naming.js` без него красная, а CI релиза гоняет `bun test`.
  Поэтому тест и `bun test` — в той же фазе, что `naming.js`.
- **`check:etalons` проверяет существование путей.** Эталон на `application/localization` можно
  ставить только после фактического переезда `kanalveschaniya`; до этого — старый путь.
- **Object literal теряет реактивность.** Хук, возвращающий обычный объект, молча ломает `bind:` и
  пропсы: `bind:` на члене объекта Svelte 5 компилирует, ошибка видна только в браузере. Отсюда
  класс с `$state`-полями.
- **Пустой SSH-агент.** После перезагрузки не работают ни подпись коммитов, ни `bun install` (uiu —
  git-зависимость в GitHub по SSH). Лечится `ssh-add` в терминале.
- **Ложное «559 строк».** В ревизии и заметке фигурировал `animation-node.component.svelte` на
  559 строк; на деле 61, кандидаты — `animation-timeline` (210) и `actions-panel` (189). Исправлено.
- **`kanalveschaniya` не трогать целиком**: в `master` лежат незакоммиченные `journal/backlog/...` и
  `journal/plans/`; переезд — только веткой и только `application/shared/notification.util.ts`.

## Остаток

- План не начат: ни одна фаза не выполнена. Ветки `refactor/web-flow-mapper` и `chore/small-fixes`
  локальные, не пушены; бэклог, план и этот дневник не закоммичены.
- Открытые вопросы плана: имя файла реестра, композиция чистых юс-кейсов, принуждение алиасов
  (review или линт), ID правила компонент/хук, ветка web (`refactor/web-cleanup` от mapper-ветки —
  рекомендация).
- Следующий шаг — фаза 1 (editor hook); затем правила в плейбуке, потом локализация и остальные
  компоненты.
