# 2026-12-07 — фаза 9: нода анимации на три роли и правило процесса

Фаза 9 плана `iwwwanow_architecture/journal/plans/2026-12-07_playbook-v1.4-and-service.md` — последняя.
Ветка `refactor/web-animation-node-roles` (6 коммитов) влита локально в `master` и запушена
(`0d5378f`), CI зелёный (run `47909178786`). В этой же сессии исправлено правило процесса в
`iwwwanow_architecture`: обязательных PR больше нет; статус плана обновлён, выпущен `v1.6.1`.

## Сделано

- `animation-node.component.svelte`: 559 → 61 строка. Родитель — координатор: держит `Session`,
  `data`, `setData`, `groups`, свёрнутые группы, выбор ключа и `TimelineZoom`.
- Четыре компонента в `components/nodes/animation/` (+ `index.ts`):
  - `animation-transport.component.svelte` — транспорт, кадр, fps, окно `start`/`end`, `cycle`, `fit`;
  - `animation-channels.component.svelte` — группы дорожек, кривая, `+ key`, `×`, drag внутри группы;
  - `animation-timeline.component.svelte` — линейка, playhead, ромбы ключей, drag ключей, скролл, зум;
  - `animation-key-settings.component.svelte` — строки выбранного ключа: кадр, значение, удаление.
- Чистые помощники в `hooks/`: `number-field.hook.ts` (`numberField`, `wholeFrom`),
  `key-selection.hook.ts` (`SelectedKey`, поиск трека/ключа, `keyFrameFits`, `clampToBounds`),
  `windowFrom` и `movePlayhead` в `timeline.hook.ts`, `localX` в `timeline-view.hook.ts`,
  `TimelineZoom` в `timeline-zoom.hook.svelte.ts`.
- +10 unit-тестов: `number-field.hook.test.ts`, `key-selection.hook.test.ts`, случаи в
  `timeline.hook.test.ts` и `timeline-view.hook.test.ts`. Итого 971 тест (contract 278, lib 190,
  toasts 8, web 348, server 147).
- `iwwwanow_architecture`: `docs/process.md` — «Любая правка — conventional commit в `master`; ветка
  по желанию, вливается локально, PR не нужен». Убраны упоминания PR из `docs/adoption.md`,
  `docs/rules/docs.md`, `docs/rules/testing.md`, бэклога `service-profile-gaps`; в плане обновлены
  статус, таблица фаз 1–9, 971 тест, ветки/коммиты, отклонения 8–9 и версии. Коммиты `aad281b`,
  `93b3520`, CI `47913067190`, тег `v1.6.1`.
- `journal/planning.md`: фазы 1–9 закрыты, добавлена ссылка на этот дневник.

## Решения

- **Три роли — четыре компонента.** Таймлайн смешивал транспорт (линейка, playhead, зум) и ключи
  (ромбы, drag, выбор); разнёс их на `animation-timeline` и строки ключа — правка одной роли не
  трогает остальные. Дорожки и строки параметров — отдельно.
- **Общее состояние осталось в родителе.** Выбор ключа — `$state` родителя, дети получают его через
  `bind:selected` (`$bindable`); свёрнутые группы — `SvelteSet`, `timeline` читает его для скрытых
  строк; зум — один `TimelineZoom` на транспорт и таймлайн. Дублировать состояние в четырёх детях
  дороже, чем один координатор.
- **`TimelineZoom` знает окно сам.** Класс держит ширину таймлайна, `zoom` и `end` окна
  (`TimelineEndUseCase`), отдаёт `fit`/`px`/`frameX`. Транспорт только сбрасывает зум; таймлайн
  привязывает `clientWidth` и крутит `step()`. Порог `fit` не дублируется в компонентах.
- **`movePlayhead` в хуке.** Скрабб таймлайна и кнопки транспорта двигают playhead одинаково:
  остановить play, зажать в окно. Одна функция с интерфейсом `{ stop, setPlayhead }` вместо копии в
  двух компонентах.
- **Правило PR было из плейбука, не из этой работы.** `docs/process.md` требовал PR на любую правку;
  план это повторял. Владелец работает один: коммит в `master` локально, затем push, без PR. Правило
  исправлено, план приведён к тому же.

## Проверка

- `bun run typecheck`, `bun run lint`, `bun run test` — зелёные, 971 тест.
- Вживую в headless Chromium (dev-стек, `?toast=animation`, настоящие события мыши):
  - ключ — клик открывает строки параметров; типизированное `0.125` меняет title ромба и сохранённый
    тост;
  - группа сворачивается: дорожки 4 → 3, строки ключей 4 → 3, summary-строка остаётся; разворот
    возвращает;
  - скрабб линейки: кадр 0 → 18, playhead уезжает;
  - Ctrl+wheel: `--frame-width` 25.68 → 32.10 px; `fit` возвращает 25.68 и снова disabled;
  - drag ключа: кадр в строках параметров и в сохранённом тосте совпадает (23 → 28);
  - окно: `start` 4 / `end` 20 → `start` в тосте 4, `frames` 17, вуаль 102.71 / 539.23 px; кнопки
    `end` / `start` дают кадры 20 / 4; fps 30 и `cycle` вкл/выкл пишутся в тост.
- CI: `xtc-toaster` — успех; `iwwwanow_architecture` — успех, semantic-release выпустил `v1.6.1`
  (patch, `packages/eslint-config` тоже `1.6.1`, код пакета не менялся).
- CI фазы 8 (`67ff97b`, run `47903517489`) после outage GitHub создался и прошёл успешно.

## Подводные камни

- **Имена в `components/nodes/`.** Оверрайд линтера требует `*-node.component.svelte` для прямых
  детей `nodes/`. Подпапка `nodes/animation/` проверяется общим правилом (`*.component.svelte`), поэтому
  там обычные имена и свой `index.ts`; импорт — `./animation`.
- **`$bindable` с `$state` родителя.** `bind:selected` работает, но тип в детях —
  `SelectedKey | null` с дефолтом `$bindable()`; без явного типа svelte-check ругается.
- **Руны в `bun test` не компилируются.** `TimelineZoom` с `$state` юнит-тестами не покрыт — как и
  сторы. Проверяются чистые помощники, класс проверен вживую.
- **Пустое число в input — это NaN, не 0.** `Number("")` даёт 0; тест `numberField` должен подставлять
  `NaN` для пустого поля, иначе «отказ» не воспроизводится.
- **В headless drag считает screen px, а `px` — layout px.** Канва может быть отмасштабирована:
  сдвиг «на 3 кадра» по координатам мыши даёт другое число кадров. Проверять надо совпадением строк
  параметров и сохранённого тоста, а не ожидаемым кадром.
- **При `fit` ширина контента не меняется при смене окна.** `width = end * fit`, а `fit` = ширина /
  `end`; проверять окно надо по вуалям (`past_before` / `past`) и `--frame-width`, не по width.
- **`remeasure` остался в родителе.** `useUpdateNodeInternals` берётся один раз, дети получают
  `remeasure`; иначе три копии хука и рассинхрон при сворачивании групп.

## Остаток

- **Ручной прогон UI человеком** после фаз 5 и 8–9: `Session` unit-тестами не покрыт. Фазы 8–9
  проверены headless; граф без связи input→output в браузере после фазы 5 так и не открывался.
- `upload.too_large` по-прежнему показывает `megapixels` как MB — не правил, вне плана.
- Проект остаётся на `@iwwwanow/eslint-config 1.6.0`: в `1.6.1` код пакета не менялся, бамп не нужен.
