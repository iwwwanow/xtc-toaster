# Ревизия web: editor-хук, локализация и мелкие правки

Повестка ревизии — `journal/backlog/2026-12-08_web-review-ports-components.md`, ревью плана — в
`journal/diary/2026-12-08_web-architecture-cleanup.md`. Mapper-рефакторинг уже сделан и в план не входит;
ветка переименована в `refactor/web-cleanup` (бывшая `refactor/web-flow-mapper`). Открытые вопросы
закрыты владельцем 08.12 — решения в таблице ниже.

## Цель и приёмка

- `editor.component.svelte` — разметка (ориентир ≤ 80 строк); логика в `hooks/editor.hook.svelte.ts`,
  `useEditor(session)` собирает приватные хуки по ролям. Приёмка: `typecheck`/`lint`/`test` зелёные;
  ручной прогон (drag из меню, drop на связь, Alt-копия, зона удаления, reconnect, arrange, вход и выход
  из группы) ведёт себя как до правки.
- В плейбуке зафиксировано согласованное: ключи сообщений в `application/localization/`, тексты и
  загрузчик — в `infrastructure/localization/` (во всех профилях), межслойные импорты — через баррель
  слоя (в web — tsconfig-алиас) и это держит линтер, компонент — разметка, хук — поведение
  (`arch-nam-07`).
  Приёмка: в `~/Projects/iwwwanow_architecture` зелёные `bun test`, `bun run check`,
  `bun run rules:index`, `bun run check:etalons`.
- Web приведён к согласованному: `MenuItem` в presentation, константы у владельцев, presentation-utils в
  `presentation/utils/`, TODO вычищены, реестр сообщений в `application/localization/`, межслойные
  импорты — через `web/application`. Приёмка: `bun run typecheck`, `bun run lint`, `bun run test` по
  репозиторию.
- `kanalveschaniya` унифицирован: `TEXT_PARAMS`/`Notification` — в `application/localization/`, тексты —
  в `infrastructure/localization/`; эталон `arch-txt-02` обновлён. Приёмка: `typecheck`, `lint`, `test`,
  затем `check:etalons` в архитектуре.
- Ничего не пушится; релизы и теги — только владелец.

## Контекст и ограничения

- `xtc-toaster`: ветка `refactor/web-cleanup` (переименована из `refactor/web-flow-mapper`; `53474a4`,
  `bcbfdaa`, `892fb9b` — план, дневник и повестка), не пушена.
- `iwwwanow_architecture`: ветка `chore/small-fixes` (`b068cb8`, `arch-nam-06`), не пушена; последний
  релиз v1.7.1 (GitHub API, 08.12). В web запинен `@iwwwanow/eslint-config` 1.7.1, в
  `kanalveschaniya` — 1.3.1.
- `kanalveschaniya`: `master`, незакоммиченные `journal/backlog/2026-12-07_data-dir-backup-deferred.md` и
  `journal/plans/` — не трогать. `service()` в 1.3.1 уже принимает `scopeDirs`, локальный override
  возможен без релиза конфига.
- Решение о месте контракта сообщений (ключи и `{ key, params }` — `application/localization/`,
  тексты и `t.localization.ts` — `infrastructure/localization/`) записано в
  `iwwwanow_architecture/journal/backlog/2026-12-07_service-profile-gaps.md`, §`arch-txt-01`, и закрыто
  владельцем 08.12. Оно применяется к web и service одинаково.
- Линтер 1.7.1 разрешает `*.localization.ts` только в `infrastructure/localization/`; проект умеет
  переопределять `scopeDirs` в `packages/web/eslint.config.js` (и `kanalveschaniya/eslint.config.js`),
  поэтому переезд не ждёт релиза конфига.
- Правило `arch-nam-04` действует на все профили: в service tsconfig-алиасов нет, поэтому
  «баррель слоя» там остаётся обычным путём; в web баррель доступен и алиасом.
- Mapper-рефакторинг уже в ветке: `FlowMapper`, `ScopeMapper`, `shared/layout.util.ts`, `isFixed` и
  `Level` в `entities`; `arch-nam-06` с `Since: 1.8.0`, ещё не выпущен.
- Вне области: `packages/server`, проекты кроме `kanalveschaniya`, пуш, релизные теги; переезд
  `presentation` под `infrastructure` не пересматривается.

## Решения и обоснования

| Решение | Почему | Отклонённые варианты |
| --- | --- | --- |
| Ключи сообщений — в `application/localization/`, тексты и загрузчик — в `infrastructure/localization/`, одинаково для web и service | закрыто владельцем 08.12; контракт — не порт и не shared-помощник; `arch-txt-01/02` сейчас обещают контракт в портах, это правится | контракт в `ports/` или `application/shared` |
| `kanalveschaniya` переезжает вместе с web, эталон обновляется после переезда | унификация профилей; эталон не может указывать на несуществующий путь (`check:etalons` проверяет файлы) | оставить эталон в `shared`, правило с оговоркой для service |
| Межслойные импорты — через баррель слоя; в web — tsconfig-алиас (`web/application`); внутри слоя — относительный; тесты — те же правила | одинаковый стиль без особого тестового исключения; алиасы уже есть, баррели и направления держит `boundaries` | отдельное правило для тестов |
| Порты и репозитории остаются интерфейсами, реализации — классы с `implements` | `arch-uc-04` говорит «интерфейс порта»; сборка ручная, DI-токенов нет; TS структурный, abstract class не запретит объект-фейк; тестовые фейки — литералы по `arch-tst-04` | abstract class для всех портов и репозиториев |
| `state/` не переименовываем | `arch-nam-01` уже занял `store` под хранилище одного адаптера (`infrastructure/repositories/`), а `store.svelte` — под `state/`; `store/` даст коллизию | `store/` для UI-состояния |
| presentation-utils в `presentation/utils/`, `flow-view.util.ts` остаётся в `state/` | `deadline`, `rendered`, `errorText` — помощники без своего состояния; `flow-view.util.ts` — view model (`FlowView`), не утилита | общий `presentation/shared`, оставить всё в `state/` |
| Константы таймаутов — в сторах-владельцах | `RENDER_TIMEOUT_MS` — политика render-стора, `EXPORT_TIMEOUT_MS` — export-стора; `deadline.util.ts` остаётся механизмом | каталог `presentation/constants/` без скоупа |
| `config.ts` — в корне `src/`, `main.ts` — в `entrypoints/` | `composition/root.module.ts` импортирует `AppConfig`: config в entrypoints дал бы обратное направление; `main.ts` закреплён `nam-01`, вход — `bnd-08` | config в entrypoints, main в корне |
| `editor.context.ts` остаётся в `state/` | `nam-01` прямо кладёт `context` в `state/`; это не хук, а пара set/get для узлов, которые xyflow монтирует сам | `hooks/` (потребовал бы правки правила) |
| Логика editor — в `hooks/editor.hook.svelte.ts`, `useEditor(session)` — инстанс класса с `$state`-полями | `$state`/`$effect` требуют `.svelte.ts`; класс с `$state` (как `RowDrag` в `row-drag.hook.svelte.ts`) сохраняет реактивность и `bind:`; компонент остаётся разметкой | object literal (теряет реактивность), `editor.component.ts` |
| Внутри `useEditor` — 4 приватных хука: `canvas` (arrange+viewport), `menu-drop`, `node-drag`, `connections` | один 250-строчный хук повторяет проблему компонента; `canvas`, а не `arrange`, — рядом живёт `arrange.hook.ts` (elk) | `arrange.hook.svelte.ts` рядом с `arrange.hook.ts` |
| `SvelteFlow` получает пропсы spread-ом | Svelte 5 поддерживает `<SvelteFlow {...flow} />`; все `on*`, `isValidConnection`, `nodes/edges/nodeTypes` — пропсы; дети и `bind:` остаются в разметке | перечислять 15 пропсов в разметке |
| Устаревшие TODO снимаем только `add-track`, `wire.component`, `labels.hook`; `track-param`, `add-linked-track`, `move-keys` — вместе с переездом в `shared` | их вопросы — записанный контекст к решению о композиции; решение принято (функции), поэтому TODO уходят тем же коммитом, что и переезд | снять всё сразу |
| Релиз плейбука — `feat`, `1.8.0` вместе с `arch-nam-06` | `releases.md:10`: `feat` → minor; новый каталог + новое правило + поведение конфига | `patch` из заметки |
| Межслойный импорт держит линтер (`no-restricted-imports`, `../**/<слой>`), а не только ревью | рецидив после разовой миграции ловится на `lint`, а не на ревью; паттерн проверен на ESLint 10: `../../application` и `../../../application` ловятся, `web/application` и `../sibling` — нет | review-only, кастомное правило |
| Имена хуков — по понятию, `use` только в функции: `canvas.hook.svelte.ts` → `useCanvas()` | конвенция проекта: `arrange.hook.ts`, `node-menu.hook.ts`, `row-drag.hook.svelte.ts`; `.svelte` в имени — только там, где руны | `use-canvas.hook.svelte.ts` |
| Реестр сообщений — `message.localization.ts` | имя по понятию, совпадает с типами `Message*`, параллель с `notification.localization.ts` в service; не устареет второй семьёй сообщений | `editor.localization.ts` |
| Чистые `ParamOf` / `TrackLink` / `TrackParam` — функции `application/shared/*.util.ts` | без I/O и состояния это помощники (`uc-08`), а не сценарии; `new` исчезает у 14 потребителей, `uc-02` перестаёт нарушаться | инжектить в конструкторы — церемония без выгоды: подменять нечего |
| Новое правило компонент/хук — `arch-nam-07` | своё правило со своими ссылками и `Since`; `nam-05` — про роль одного модуля, а не про пару файлов и направление данных | абзац в `arch-nam-05` |
| Ветка — одна, `refactor/web-cleanup` (переименована) | история mapper-коммитов сохраняется, отдельных веток на ревизию не заводим | новая ветка поверх mapper-ветки |
| Фаза 6: переводим только `animation-timeline.component.svelte` | решение владельца 08.12: список сократили до одного компонента, поэтому переезд идёт в этой ревизии; `editor` — эталон | сразу `actions-panel` и `animation-channels` |

## Фазы

### 1. Editor: разметка и хуки

**Статус:** сделано — `fa52ab7`; ручной прогон в браузере — за владельцем.

- Создать `packages/web/src/infrastructure/presentation/hooks/editor.hook.svelte.ts`: класс с
  `$state`-полями (`zone`, `zonesShown`, `overZone`, `flowElement`) и `$derived`-пропсами (`flow`);
  `useEditor(session)` возвращает его инстанс. Приватные хуки, имя файла — по понятию: `canvas.hook.svelte.ts`
  (arrange + viewport, `useCanvas`), `menu-drop.hook.ts` (обработчики `dragover`/`drop`, `useMenuDrop`;
  суффикс `.svelte` — только если понадобятся руны), `node-drag.hook.svelte.ts` (`useNodeDrag`),
  `connections.hook.svelte.ts` (canConnect, connect/reconnect, onClickConnectEnd, wire reconnecting,
  `useConnections`).
- `editor.component.svelte` оставить только разметку: `<SvelteFlow {...editor.flow}>` с детьми
  (`NodeMenu`, `ActionsPanel`, …), `<DragZones … bind:zone={editor.zone} />`, wrapper с нативными
  `ondragover`/`ondrop`, `bind:this={editor.flowElement}`.
- Проверка/приёмка: `bun run --filter @xtc-toaster/web typecheck`, `lint`, `test`; в браузере
  (`bun run web:dev` + `server:dev` или `docker compose up`): drag из меню в пустое место и на связь,
  Alt-копия, drag в зону удаления, reconnect провода на узел и в пустоту, кнопка arrange, вход/выход из
  группы с сохранением viewport.
- Откат: revert коммита фазы; компонент не трогали больше нигде.

### 2. Плейбук: правила и конфиг

**Статус:** сделано — `81fc66c`.

Работа в `~/Projects/iwwwanow_architecture`, ветка `chore/small-fixes`.

- `docs/rules/naming.md`, `arch-nam-01`: `localization` — контракт в `application/localization/`,
  тексты и загрузчик в `infrastructure/localization/`.
- `arch-nam-04`: «межслойный импорт — через баррель слоя (в web — tsconfig-алиас слоя); внутри слоя —
  относительный; тесты — те же правила, что и код». Профиль-нейтрально: в service алиасов нет, путь
  остаётся обычным.
- Новое правило компонент/хук в `naming.md`, ID `arch-nam-07`: `.component.svelte` — разметка; данные и
  обработчики приходят объектом-инстансом из парного `*.hook.svelte.ts`, в разметку — spread; дети,
  `bind:` и собственно хук-разметка остаются в компоненте. Эталон — editor после фазы 1.
- `docs/rules/texts.md`: `arch-txt-01` — контракт в `application/localization/`; `arch-txt-02` — реестр
  в `application/localization/`, виден через его баррель; тексты — в `infrastructure/localization/`.
  Эталон `kanalveschaniya/...` пока оставить старым: новый путь появится в фазе 4, иначе
  `check:etalons` упадёт.
- `docs/profiles/web.md`, `docs/profiles/service.md`: в дерево добавить
  `application/localization/ # контракт сообщения { key, params } и реестр ключей`.
- `packages/eslint-config/src/naming.js`: `*.localization.ts` и `*.localization.test.ts` —
  `**/{infrastructure,application}/localization/` (braces уже используются у `*.util.ts`).
- `packages/eslint-config/src/web.js`: `no-restricted-imports` — `../**/application`,
  `../**/infrastructure`, `../**/entrypoints` и `../**/<слой>/**` для глубоких, сообщение «межслойный
  импорт — через алиас слоя»; конфиг не должен ловить `web/*` и импорты внутри слоя.
- `packages/eslint-config/test/web.test.js:201`: обновить ожидание `SCOPE_DIRS["*.localization.ts"]` на
  новый паттерн в том же коммите; рядом — тест блока `no-restricted-imports` (паттерны и сообщение).
- Проверка/приёмка: `bun test`, `bun run rules:index`, `bun run check`, `bun run check:etalons`.
- Откат: revert коммита; ветка локальная.

### 3. Web: мелкие правки

**Статус:** сделано — `33510e2`, `dab1b84`, `b389b32`, `bbee321`, `37fbbd7`, `d1a319d`.

В `xtc-toaster`, отдельные коммиты.

- `menu-item.entity.ts`: `MenuItem`, `groupItem`, `itemGroup` перенести в
  `hooks/node-menu.hook.ts`; `MenuNodeType` оставить в `application` и использовать `CreateNodeUseCase`-ом.
- TODO: снять только устаревшие `add-track`, `wire.component`, `labels.hook`; `render.store` про
  уведомление — в `journal/planning.md`, из кода убрать. `track-param`, `move-keys`, `add-linked-track`
  уходят вместе с переездом в `shared` (следующий пункт).
- Композиция: вынести `ParamOfUseCase`, `TrackLinkUseCase`, `TrackParamUseCase` в
  `application/shared/param-of.util.ts`, `track-link.util.ts`, `track-param.util.ts` функциями
  (вариант B), обновить `add-linked-track` и `move-keys` (остаются юс-кейсами), их тесты и 14 мест
  `new` в сторах / компонентах / хуках, затем снять оставшиеся TODO.
- Константы: `RENDER_TIMEOUT_MS` — в `render.store.svelte.ts`, `EXPORT_TIMEOUT_MS` — в
  `export.store.svelte.ts`; `deadline.util.ts` без бизнес-констант.
- Utils: `deadline.util.ts` (+тест), `rendered.util.ts` (+тест), `message.util.ts` (`errorText`) — в
  `presentation/utils/` с баррелем; `state/index.ts` и импорты обновить; `flow-view.util.ts` остаётся.
  `errorText` переименовать в `error-text.util.ts`, чтобы не путался с `application/localization`.
- Импорты: межслойные относительные (`../../../application`, `../../application`) — на `web/application`
  в коде и тестах; `web/infrastructure` — только из entrypoints/composition (boundaries не пустит из
  presentation). Пока конфиг 1.7.1 правила не несёт, `no-restricted-imports` включён локально в
  `packages/web/eslint.config.js` (блок дописывается после `web({...})`); после релиза 1.8.0 — снять
  (фаза 5). 13 тестов `application`, импортирующих свой баррель (`../../../application`), переходят на
  прямые импорты соседних директорий — этого требует `nam-04`.
- Проверка/приёмка: `bun run typecheck`, `bun run lint`, `bun run test`.
- Откат: коммиты по пунктам, откат по одному.

### 4. Локализация: переезд реестра (web и kanalveschaniya)

**Статус:** сделано — web `9e9348d`, kanalveschaniya `9b4bf22` и `55e5929`, плейбук `72ab0b3`; `check:etalons` зелёный.

- Web: `application/shared/message.util.ts` → `application/localization/message.localization.ts` +
  `application/localization/index.ts`; `application/index.ts` экспортирует новую директорию;
  `shared/index.ts` — без message; импорты `Message`/`MessageKey` — в `from-toast-file.use-case.ts`,
  `group-selection.use-case.ts` и их тестах, плюс `t.localization.test.ts` через баррель `application`.
- `packages/web/eslint.config.js`: временный `scopeDirs` override для `*.localization.ts` и
  `*.localization.test.ts` — `**/{infrastructure,application}/localization/`.
- `kanalveschaniya`: ветка `refactor/localization-contract` от `master`; `application/shared/notification.util.ts`
  → `application/localization/notification.localization.ts` + `application/localization/index.ts`;
  `application/shared/index.ts` без `notification.util`; `eslint.config.js` — тот же `scopeDirs`
  override (1.3.1 его принимает); пользовательские тексты не трогать.
- После обоих переездов: обновить эталон `arch-txt-02` в `docs/rules/texts.md` на
  `kanalveschaniya/src/application/localization/notification.localization.ts` и прогнать
  `bun run check:etalons`.
- Проверка/приёмка: в web `typecheck`, `lint`, `test`, `t.localization.test.ts` видит реестр; в
  kanalveschaniya `typecheck`, `lint`, `test`; в архитектуре `check:etalons`.
- Откат: revert переездов и override по коммитам; тексты не трогали.

### 5. Владелец: релиз и пин

**Статус:** сделано — плейбук `df870f4` → `v1.8.1`, xtc-toaster `3c65b99`, kanalveschaniya `d62b645`.

- Перед `bun install` (uiu — git-зависимость, ходит в GitHub по SSH) и подписью коммитов:
  `ssh-add ~/.ssh/id_ed25519` в терминале (агент systemd; путь — из `echo $SSH_AUTH_SOCK`), иначе fetch
  и подпись падают.
- `1.8.0` выпущен `v1.8.0` (тег, GitHub Release, пакет в GitHub Packages) со второй попытки: первый ран
  был привязан к `b8a594e`, этот коммит к шагу релиза уже исчез из `master` (force-push), и push тега
  упал с `missing necessary objects` — тег и пакет не выпустились, хотя релизный коммит `1.8.0` лёг в
  `master`. Rerun привязан к тому же SHA и отказывается; по решению владельца `master` откатан к
  `72ab0b3` и запушен с `--force-with-lease`, новый ран выпустил релиз целиком.
- web и server: `@iwwwanow/eslint-config` 1.8.0, из `packages/web/eslint.config.js` сняты `scopeDirs`
  override и блок `no-restricted-imports`, `packages/web/AGENTS.md` — пин на версию плейбука.
  `typecheck`, `lint`, `test` (354 web + 147 server), `vite build` зелёные.
- Подъём kanalveschaniya 1.3.1 → 1.8.0 упёрся в политику профиля `service` с 1.6.0: она расходилась с
  собственными правилами на четырёх рёбрах (`repositories → db` — `arch-db-01`; `localization →
  application` — `arch-txt-02`; `adapters`/`workers → localization` — `arch-txt-01`; `adapters →
  repositories` — `uc-05`). Решение владельца 08.12: править профиль, а не проект — `1.8.1` (`df870f4`)
  добавляет эти рёбра через баррели суб-областей, остальные направления между ними остаются закрытыми.
- Схема БД — через баррель: `db/index.ts` реэкспортирует `./schema`, `db/schema/index.ts` — оба файла
  схемы; репозиторий берёт таблицы из `../db`. Соединение тоже видно в барреле, открывать его
  репозиторию нельзя — это держит ревью (в комментарии политики и в `db/index.ts`).
- kanalveschaniya: 6 файлов (5 репозиториев + `telegram-resource-refs.store.ts`) на `../db`, локальный
  `scopeDirs` override снят, пин v1.8.1; `typecheck`, `lint`, `test` (81), `check:etalons` зелёные.
- Проверка/приёмка: `bun install`, `lint` без override в обоих проектах, `check:etalons` в архитектуре.
- Откат: вернуть override и предыдущую версию конфига.

### 6. Остальные компоненты: решение и таймлайн

**Статус:** решено и сделано — `fad7b70`; ручной прогон таймлайна в браузере — за владельцем.

- Решение владельца 08.12: переводим только `animation-timeline.component.svelte` (210 строк, скрипт
  ~120). `panels/actions-panel.component.svelte` (189) и
  `nodes/animation/animation-channels.component.svelte` (170) остаются как есть — они кандидаты на
  будущее, не на эту ревизию; `animation-node.component.svelte` — 61 строка, не кандидат.
- Список сократился до одного компонента, поэтому отдельный план не понадобился: переезд сделан здесь
  по `arch-nam-07`. `animation-timeline.hook.svelte.ts` (`useTimeline(props)`) держит scrubbing, wheel и
  drag ключей; `animation-timeline.component.svelte` — разметка.
- Данные приходят в хук аксессорами (`() => data`, `() => view`), а не значениями: литерал захватил бы
  первое значение и молча потерял реактивность. `bind:clientWidth` и `bind:this` — по `$state`-полям класса.
- `DRAG_THRESHOLD` уехал из `components/controls/slider.util.ts` в `presentation/utils/pointer.util.ts`:
  его делят слайдер и таймлайн, а хуку не стоит зависеть от `components/`.
- Проверка/приёмка: `typecheck`, `lint`, `test`, `vite build` зелёные; ручной прогон (scrub, Ctrl+wheel,
  drag ключа и summary-ключа, клик-выбор, locked) — за владельцем.
- Откат: revert `fad7b70`; разметка повторяет прежнее поведение.

## Риски

Открытых вопросов нет: имя реестра, композиция, линт алиасов, ID правила, ветка и имена хуков закрыты
владельцем 08.12 — решения в таблице.

- **Реактивность `useEditor`.** Возврат — инстанс класса с `$state`-полями (как `RowDrag`), иначе
  `bind:zone`/`bind:this` и пропсы `DragZones` теряют реактивность. Если spread `{...editor.flow}`
  всё равно не обновляет `nodes`/`edges`, передать их явными пропсами, остальное — spread; проверять
  живым прогоном.
- **Порядок эталона.** Закрыт фазой 4: эталон обновлён после переезда `kanalveschaniya` (`72ab0b3`).
- **`scopeDirs` override.** Проверен фазой 4: braces-паттерн работает в web и `kanalveschaniya`.
- **Алиасы и суб-области.** `web/infrastructure` из presentation запрещён boundaries; локализацию и
  суб-баррели presentation берут относительным путём. Не ломать при массовой замене.
- **`no-restricted-imports` в `.svelte`-файлах.** Блок правила применяется и к `src/**/*.svelte` —
  проверено `lint` фазы 3. Паттерн `../**/application` на ESLint 10 уже проверен: ловит
  `../../application` и `../../../application`, не трогает `web/application` и `../sibling`.
- **Глубокие относительные импорты в слой.** Паттерн `../**/application/**` добавлен в фазе 3; проверен на
  ESLint 10 — ловит `../../application/entities`, алиас `web/application/...` и импорт внутри слоя
  (`../../localization`) не трогает.
