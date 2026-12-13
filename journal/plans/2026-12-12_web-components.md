# Web: компоненты на хуки, отладочный вход и баннер рендера

Ветка — `refactor/web-components`, база — `master` (текущий HEAD). Независима от серверных задач, кроме
`RENDER_MAX_LAYERS` (задача 2); не трогать `layers-node.component.svelte`, чтобы не пересечься.

**Статус (13.12):** сделано и влито в `master` (`690cdcf`, merge `--no-ff` ветки `refactor/web-components`,
7 коммитов `78b21f7`…`f6d2533`). Фазы 1–6 закрыты, гейты и `vite build` зелёные, headless-прогон по фазам
и независимое ревью без замечаний; ручной прогон UI владельцем не проводился. Дневник —
`journal/diary/2026-12-13_web-components-hooks.md`.

## Цель и приёмка

Закрыть `arch-nam-07` в семи компонентах, `arch-bnd-08` для отладочного входа, `arch-nam-01` для
`config.test.ts`; вынести ошибку рендера в видимый баннер. В конце:

- у каждого из семи компонентов есть парный `*.hook.svelte.ts` (или `.hook.ts`, если рун нет):
  `actions-panel`, `animation-channels`, `animation-key-settings`, `animation-transport`, `slider`,
  `selection-toolbar-panel`, `node-menu-panel`. Компонент — разметка, дети, `bind:` и собственная
  hook-разметка; данные и обработчики — из инстанса хука.
- `debug.entrypoint.ts` удалён: `isDebugMenu`/`applyDebug` — в `composition/debug.module.ts`;
  `entrypoints/main.ts` и `app.entrypoint.svelte` импортируют из `composition`. При импорте модуля
  сайд-эффектов нет.
- `packages/web/tests/config.test.ts` → `packages/web/src/config.test.ts` (`nam-01`).
- ошибка рендера видна в `actions-panel` (баннер над кнопками), а не только в output-ноде; текст
  переводится `errorText`/`t`, нода по-прежнему подсвечивается.
- `bun run --filter @xtc-toaster/web typecheck`, `lint`, `test`, `vite build` зелёные; ручной прогон
  всех жестов и сценариев ниже проходит без изменений поведения.

## Контекст и ограничения

- **Рабочее место — отдельный worktree.** Ветка `refactor/web-components` создаётся в изолированном
  worktree (`opencode.worktree_create` или `git worktree add ../iwwwanow_xtc-toaster-web-components
  -b refactor/web-components master`); основной чекаут остаётся на `master` для мержа. Свой
  `bun install` (`NODE_AUTH_TOKEN=$(gh auth token)`, `ssh-add` для uiu), свой `.env` и свои
  `PORT`/`WEB_PORT` для dev-стека.
- `arch-nam-07` (плейбук 1.10.0): `.component.svelte` — разметка; данные и обработчики приходят
  объектом-инстансом из парного `*.hook.svelte.ts`, в разметку — spread. Эталон — `editor` и
  `animation-timeline` после 08.12.
- Владелец 08.12 сознательно отложил `actions-panel` и `animation-channels`; остальные пять не были
  записаны. Решение 12.12 — закрыть все семь до 1.0.
- `animation-timeline` уже на `useTimeline`; `animation-transport` и `animation-key-settings` уже
  используют чистые помощники (`movePlayhead`, `numberField`, `wholeFrom`, `selectedKeyOf`), перенос
  — в основном локальные `$state`/`$derived`/обработчики.
- `slider.component.svelte` держит pointer capture, порог `DRAG_THRESHOLD`, накопление `exact`,
  клик → редактирование, стрелки; ошибка здесь видна только в браузере.
- `node-menu-panel` держит нативный HTML5 DnD (`dataTransfer`, MIME `application/x-xtc-node-type`) и
  позицию подсказки; `node-menu.hook.ts` уже держит чистые пункты меню — не смешивать с UI-состоянием.
- `getEditorSession()` — контекст редактора для компонентов; хук может брать `Session` пропсом или
  контекстом, но `state → hooks → state` не должен замкнуться рантайм-циклом: хуки держат
  `import type { Session }`.
- `import-x/no-internal-modules` требует импорт хука через баррель `../hooks`, не файлом.
- `RENDER_MAX_LAYERS` клиенту — задача 2; баннер рендера здесь только показывает уже существующий
  `session.renderError`.
- Вне области: редизайн UI (владелец рисует вручную), `layers-node`, `editor` (уже эталон).

## Решения и обоснования

| Решение | Почему | Отклонённые варианты |
| --- | --- | --- |
| Хук на каждый компонент, класс с `$state`-полями | `bind:` и `$derived` работают только с инстансом класса (паттерн `RowDrag`/`useEditor`); object literal теряет реактивность молча | Один общий `useEditorUi` на семь компонентов — свалка и лишние зависимости |
| Данные в хук — аксессорами (`() => data`, `() => view`) | Литерал захватывает первое значение; `state_referenced_locally` уже ловил это в таймлайне | Значения пропсами — молчаливая потеря реактивности |
| `node-menu-panel` — отдельный `useNodeMenuPanel`, чистые пункты остаются в `node-menu.hook.ts` | Один файл — одна роль; DnD/подсказка не должны тянуть доменные данные | Сложить всё в `node-menu.hook.ts` — смешение ролей |
| `slider` — `useSlider(props)` с тем же pointer capture | Поведение чувствительное; хук сохраняет `setPointerCapture`, порог и `clicked` | Переписать слайдер на «правильный» drag — меняет поведение, не задача ревизии |
| Отладочный сценарий — `composition/debug.module.ts` | `bnd-08` прямо называет этот модуль; I/O при вызове, не при импорте | Исключение в правиле для `entrypoints` — второй источник истины |
| `config.test.ts` — в `src/` | `nam-01` кладёт unit-тест конфига рядом; сейчас он в `tests/`, где живут интеграционные | Оставить в `tests/` и записать отступление — ложный долг |
| Баннер — в `actions-panel` | Панель видна всегда; output-нода может быть за экраном. Владелец выбрал actions | Тост — нужна новая инфраструктура; отдельная панель — ещё одна поверхность |
| Баннер без dismiss | Ошибка живёт до следующего рендера/очистки (`renderError`), как output-нода; лишнее состояние не нужно | Кнопка «закрыть» — новый UI-стейт ради временного сообщения |

## Фазы

### 1. `actions-panel` + баннер рендера

- `hooks/actions-panel.hook.svelte.ts` — `useActionsPanel(session)`: `armed` + `disarm` + `onDestroy`-
  эквивалент (в хуке — `$effect`/`onDestroy` из `svelte`), `exportOpen`, `settings`/`set`,
  `loopMode`/`onloopmode`, `numberField`, `onchange` файла, `onclear`.
- `actions-panel.component.svelte` — разметка, `{...panel}`/явные пропсы; оставить `bind:this` файла,
  если нужен, в компоненте.
- Баннер: `{#if session.renderError}` над `download`, текст `errorText(session.renderError)`,
  класс `field__error_ai-generated`; output-нода не трогается.
- Проверка: `typecheck`/`lint`; вручную: armed-кнопка (2 клика, 3 с), импорт/экспорт тоста,
  loop-режимы, ошибка рендера видна в панели.
- Откат: revert коммита; компонент как в `4c6eeee`.

### 2. `animation-channels`, `transport`, `key-settings`

- `hooks/animation-channels.hook.svelte.ts` — `useAnimationChannels({ data: () => data, ... })`:
  группы, `SvelteSet` свёрнутых, drag строк, `+ key`/`×`, кривая; `bind:selected` остаётся в
  компоненте.
- `hooks/animation-transport.hook.svelte.ts` — `useAnimationTransport({ id, data: () => data,
  view })`: `go`, `setWindow`, `setCycle`, `prevKey`/`nextKey`, `win`; `movePlayhead` остаётся
  помощником.
- `hooks/animation-key-settings.hook.svelte.ts` — `useKeySettings({ id, data: () => data, setData,
  selected: () => selected })`: `selectedTrack`/`selectedKey`/`selectedBounds`, move/remove, парсинг.
- Компоненты — разметка; `$bindable`/`bind:` не переносить в хук.
- Проверка: `typecheck`/`lint`/`test`; вручную: свернуть/развернуть группу, drag ключа и summary,
  `+ key`/`×`, кривая, окно `start`/`end`, `cycle`, `fit`, перенос playhead.
- Откат: по одному коммиту на компонент.

### 3. `slider`

- `hooks/slider.hook.svelte.ts` — `useSlider({ bounds: () => bounds, step: () => step, value: () =>
  value, onchange })`: `press`, `editing`, `clicked`, `current`, `onpointerdown/move/up`,
  `onclick`, `onkeydown`, `nudge`; `dragDelta`/`snap`/`parseTyped` остаются в `slider.util`.
- `slider.component.svelte` — разметка, `bind:` поля ввода, если есть; `setPointerCapture` —
  внутри хука на `currentTarget`.
- Проверка: `typecheck`/`lint`/`test`; вручную: drag с shift/без, медленный drag, клик → ввод,
  стрелки, locked/animated/driver, порог.
- Откат: revert коммита.

### 4. `selection-toolbar-panel`, `node-menu-panel`

- `hooks/selection-toolbar.hook.svelte.ts` — `useSelectionToolbar(session)`: `selected`, `ids`,
  `instance`, `canGroup`, `group` (измерения через `getInternalNode`), сброс `groupError` через
  `$effect`.
- `hooks/node-menu-panel.hook.svelte.ts` — `useNodeMenuPanel(session)`: `menuHref`, `ondragstart`,
  `ondragend`, `hint`, `onenter`, скрытие при скролле; `NODE_*`/`groupItem` — из `node-menu.hook`.
- Проверка: `typecheck`/`lint`/`test`; вручную: выделение → group/ungroup/open, отказ group и текст,
  DnD из меню, подсказка у края/скролла, «menu» ссылка.
- Откат: по коммиту на компонент.

### 5. Отладочный вход и `config.test.ts`

- `composition/debug.module.ts` — `isDebugMenu(config)`, `applyDebug(session, config)`; импорт
  `AppConfig` из `../config`, `Session` — type-only из infrastructure.
- `entrypoints/main.ts`, `entrypoints/app.entrypoint.svelte` — импорт из `../composition`; удалить
  `entrypoints/debug.entrypoint.ts`.
- `git mv packages/web/tests/config.test.ts packages/web/src/config.test.ts`; обновить импорт
  `./config` (был `../src/config`).
- Проверка: `typecheck`/`lint`/`test`; dev: `?menu` показывает список, `?toast=<name>` импортирует,
  `DEBUG_IMAGE` загружает картинку; при импорте `debug.module` нет fetch.
- Откат: вернуть `debug.entrypoint.ts` и импорты; тест вернуть в `tests/`.

### 6. Финальный ручной прогон

- `bun run --filter @xtc-toaster/web typecheck`, `lint`, `test`, `build`; dev-стек.
- Сценарии: drag из меню в пустое место и на связь, Alt-копия, зона удаления, reconnect на узел и в
  пустоту, arrange, вход/выход из группы, слайдер, таймлайн, импорт/экспорт/clear, ошибка рендера.
- Откат: найденный дефект — отдельный revert коммита компонента; остальное остаётся.

## Риски и открытые вопросы

- **Pointer capture и `click`.** В слайдере клик открывает ввод на release; при переносе легко
  получить «клик после drag» или потерять selection. Проверять вручную, не только typecheck.
- **Реактивность.** Хук возвращает инстанс класса; `bind:` на члене объекта молча теряет
  реактивность. Все данные — аксессорами; проверять `state_referenced_locally` в svelte-check.
- **DnD меню.** `dataTransfer.effectAllowed`/MIME должны остаться теми же; иначе drop из меню
  перестанет работать.
- **`useSvelteFlow` в хуке.** `getInternalNode` требует контекста; хук создаётся в компоненте, где
  контекст есть (как сейчас), не в `$effect` после монтирования.
- **Цикл `state → hooks → state`.** Хуки держат `import type { Session }`; рантайм-импорт состояния
  в хук может замкнуть. Проверять сборку/старт.
- **Баннер и output-нода.** Дублирование текста ошибки допустимо; если мешает — оставить баннер,
  ноду оставить с подсветкой без текста (решение владельца).
- **Открытый вопрос:** `actions-panel` и `animation-channels` владелец откладывал; сейчас закрываем
  все семь. Если время поджимает, рекомендация — сначала `actions-panel`/`animation-channels`
  (самые большие), `slider` (самый рискованный) отдельным коммитом.
