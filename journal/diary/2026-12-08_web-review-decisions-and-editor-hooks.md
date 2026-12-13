# 2026-12-08 — ревизия web: решения и editor-хуки

Вторая половина дня: закрыли открытые вопросы плана и выполнили фазу 1 — логика редактора уехала из
компонента в хуки. План `journal/plans/2026-12-08_web-architecture-cleanup.md` актуален, открытых вопросов
в нём больше нет.

## Сделано

- Ветка `refactor/web-flow-mapper` переименована в `refactor/web-cleanup` (одна ветка на ревизию,
  mapper-история сохранена). Коммиты: `892fb9b` — план, дневник и повестка; `24e1add` — решения по
  открытым вопросам; `fa52ab7` — фаза 1. Не пушено.
- Решения по всем открытым вопросам внесены в таблицу плана: реестр сообщений —
  `message.localization.ts`; композиция чистых юс-кейсов — вариант B (функции в `application/shared`);
  межслойные импорты держит линтер (`no-restricted-imports`), а не только ревью; новое правило —
  `arch-nam-07`; ветка переименована; файлы хуков — по понятию, без `use-` в имени.
- Фаза 1: `editor.component.svelte` 362 → 53 строки (только разметка и `SvelteFlow {...editor.flow}`).
  Новые файлы в `presentation/hooks/`: `editor.hook.svelte.ts` (94 строки — класс с `$state`-полями
  `zone` / `zonesShown` / `overZone` / `flowElement`, геттер `flow` со всеми `on*`, удаление по правому
  клику и `ondelete`), `canvas.hook.svelte.ts` (93 — arrange и viewport уровня), `menu-drop.hook.ts`
  (45), `node-drag.hook.svelte.ts` (70), `connections.hook.svelte.ts` (121).
- `components/links.util.ts` с тестом переехал в `presentation/utils/` (там же `drawnLinks` и
  `pointer.util.ts`) — геометрия по нарисованным связям нужна и drop из меню, и drag узла.
- Фаза 2 (плейбук, `iwwwanow_architecture`, `chore/small-fixes`, коммит `81fc66c`): `arch-nam-01`
  (реестр — `application/localization/`, тексты и загрузчик — `infrastructure/localization/`),
  `arch-nam-04` (межслойный импорт — алиас слоя, тесты по тем же правилам), новое `arch-nam-07`
  (компонент — разметка, хук — поведение), `arch-txt-01/02`, профили `web` и `service`;
  `SCOPE_DIRS["*.localization.ts"]` → `**/{infrastructure,application}/localization/`;
  `no-restricted-imports` в `web.js` (`../**/<слой>` и `../**/<слой>/**`) и тест на него.

## Решения

- **Имя реестра — `message.localization.ts`.** Имя по понятию, совпадает с типами `Message*` и с
  `notification.localization.ts` в `kanalveschaniya`; `editor.localization.ts` устарел бы со второй семьёй
  сообщений.
- **Композиция — B.** `ParamOf`, `TrackLink`, `TrackParam` — чистые вычисления над моделью, без I/O:
  по `arch-uc-08` это `application/shared/*.util.ts`, а не сценарии. Инжектить их в конструкторы
  (`uc-02` буквально) — церемония без выгоды: подменять нечего, а `new` пришлось бы писать в пяти местах
  presentation.
- **Алиасы держит линтер.** Правило `no-restricted-imports` с паттернами `../**/<слой>` и
  `../**/<слой>/**`: проверено на ESLint 10 — `../../application` и `../../../application/entities`
  ловятся, `web/application` и `../../localization` нет. В web правило включается локальным блоком в
  `eslint.config.js` до релиза конфига 1.8.0.
- **`arch-nam-07`** — правило «компонент — разметка, хук — поведение» в `naming.md`; `nam-05` про роль
  одного модуля и на пару файлов не тянет.
- **Имена хуков — по понятию**, `use` только в функции: `canvas.hook.svelte.ts` → `useCanvas()`. Так уже
  названы `arrange.hook.ts`, `node-menu.hook.ts`, `row-drag.hook.svelte.ts`.
- **`.svelte` в имени — только где руны.** `$state` / `$derived` / `$effect` обрабатывает компилятор
  Svelte, обычный `.ts` их не компилирует.

## Проверка

- `bun run typecheck`, `bun run lint`, `bun run test` по репозиторию — зелёные (web 354, server 147,
  lib 190, toasts 8); `bun run --filter @xtc-toaster/web build` собирается.
- `iwwwanow_architecture`: `bun test` (43), `bun run rules:index` (52 правила), `bun run check` (ok),
  `bun run check:etalons` (58 путей) — зелёные.
- Headless-прогон (chromium по CDP, без playwright): страница рендерится без исключений в консоли,
  кнопка arrange двигает узлы (выстраиваются в строку), drop из меню добавляет узел, правый клик
  удаляет — то есть spread-пропсы реактивны в обе стороны.
- Ручной прогон UI не делали: drag из меню указателем, drop на связь, Alt-копия, зона удаления,
  reconnect, вход и выход из группы — за владельцем.

## Подводные камни

- **Геттер `flow` вместо `$derived`-поля.** `$derived` в поле вычисляется в порядке объявления полей, то
  есть до конструктора, где создаются приватные хуки; геттер читает их при отрисовке и зависимостей не
  теряет.
- **`bind:` на член объекта** (`bind:zone={editor.zone}`, `bind:this={editor.flowElement}`) работает только
  с классом и `$state`-полями; object literal молча теряет реактивность, и видно это только в браузере.
- **Цикл `state → hooks → state`.** `editor.hook.svelte.ts` держит только `import type { Session }`,
  а `setEditorSession` вызывается в компоненте: перенос в хук дал бы рантайм-цикл через баррели.
- **`import-x/no-internal-modules`** не пустил бы `../hooks/editor.hook.svelte` из компонента — только
  через баррель `../hooks`.
- **`isValidConnection` у SvelteFlow** принимает `Edge | Connection`, а не `Connection`: метод, типированный
  `Connection`, роняет typecheck всего набора пропсов.
- **Headless-прогон шёл на профиле пользователя** — у сохранённого тоста на `localhost:5173` теперь
  arrange-позиции (граф тот же). На будущее — `--user-data-dir` во временной папке.
- **Правило алиасов доедет до web только с 1.8.0.** В `packages/web` запинен `@iwwwanow/eslint-config`
  1.7.1, поэтому `no-restricted-imports` включается локальным блоком в `packages/web/eslint.config.js`
  (блок дописывается после `web({...})`) и снимается в фазе 5 после релиза.

## Остаток

- Фазы 3–6 плана не начаты. Следующий шаг — фаза 3 (мелкие правки web): `MenuItem` в
  `hooks/node-menu.hook.ts`, константы таймаутов в сторы, `presentation/utils/` для `deadline` /
  `rendered` / `error-text`, композиция чистых юс-кейсов вариантом B, миграция межслойных импортов на
  `web/application` с локальным блоком `no-restricted-imports` в `packages/web/eslint.config.js`.
- Затем фаза 4 (переезд реестра в web и `kanalveschaniya`), фаза 5 (релиз 1.8.0 и пин — владелец),
  фаза 6 (список компонентов-кандидатов).
- Ручной прогон UI после фазы 1 — за владельцем.
