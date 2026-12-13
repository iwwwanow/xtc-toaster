# 2026-12-08 — ревизия web: локализация и таймлайн (фазы 4 и 6)

Продолжение ревизии web: закрыты фаза 4 (реестр сообщений) и фаза 6 (хук таймлайна) плана
`journal/plans/2026-12-08_web-architecture-cleanup.md`. Реестр переехал в `application/localization`
одним движением в web и `kanalveschaniya`, эталон `arch-txt-02` обновлён; из трёх компонентов-кандидатов
владелец выбрал только `animation-timeline`, он переведён на `useTimeline`. Ветки локальные, ничего не
пушено.

## Сделано

- `9e9348d` (xtc-toaster, `refactor/web-cleanup`) — `application/shared/message.util.ts` →
  `application/localization/message.localization.ts` + баррель; `application/index.ts` экспортирует
  директорию, `shared/index.ts` без message. Юс-кейсы `from-toast-file` и `group-selection` и их тесты
  берут контракт относительно (`../../localization`); `t.localization.test.ts` не менялся — он уже
  ходит через `web/application`. В `packages/web/eslint.config.js` — временный `scopeDirs` override для
  `**/{infrastructure,application}/localization/`.
- `9b4bf22`, `55e5929` (`kanalveschaniya`, `refactor/localization-contract` от `master`) — тот же переезд
  `notification.util.ts` → `application/localization/notification.localization.ts` + баррель, импорты в
  ports и трёх юс-кейсах, тот же `scopeDirs` override (1.3.1 его принимает); `AGENTS.md` — путь контракта
  в дереве и в разделе «Bot texts». Незакоммиченные `docs/` не тронуты.
- `72ab0b3` (`iwwwanow_architecture`, `chore/small-fixes`) — эталон `arch-txt-02` переведён на
  `kanalveschaniya/src/application/localization/notification.localization.ts`.
- `fad7b70` (xtc-toaster) — `hooks/animation-timeline.hook.svelte.ts` (`useTimeline(props)`): scrubbing,
  Ctrl+wheel и drag ключей/summary; компонент — разметка. `DRAG_THRESHOLD` перенесён из
  `components/controls/slider.util.ts` в `presentation/utils/pointer.util.ts`.
- `3ba9931` (xtc-toaster) — план актуализирован: статусы фаз 1–4 и 6, решение по компонентам в таблице,
  закрытые риски; в `packages/web/AGENTS.md` в список скоупов добавлен `.localization.ts`.

## Решения

- **Внутри `application` — относительный путь к реестру**, а не баррель слоя: `nam-04` запрещает баррель
  на самого себя. Через `web/application` реестр видят только внешние слои (`t.localization.test.ts`,
  сторы, `error-text`).
- **Переезд в `kanalveschaniya` — отдельной веткой от `master`**, а не в текущей рабочей: незакоммиченные
  `docs/backlog` и `docs/plans` остались вне коммитов и вне переезда.
- **Эталон обновляется только после обоих переездов**: `check:etalons` проверяет существование путей,
  ранний эталон на `application/localization` упал бы до переезда service.
- **Фаза 6: только `animation-timeline`.** `actions-panel` (189) и `animation-channels` (170) остаются
  кандидатами на будущее; список сократился до одного компонента, поэтому отдельный план не заводили —
  переезд сделан в этой ревизии по `arch-nam-07`.
- **Данные в хук — аксессорами** (`() => data`, `() => view`), а не значениями: объект-литерал захватил бы
  первое значение и потерял реактивность. `bind:clientWidth`/`bind:this` — по `$state`-полям класса
  (`content`), как `RowDrag`/`useEditor`.
- **`DRAG_THRESHOLD` — в `presentation/utils`**, а не в `components/controls`: его делят слайдер и
  таймлайн, а хуку не стоит зависеть от `components/` (обратное направление к паре компонент → хук).

## Проверка

- xtc-toaster: `bun run typecheck` (svelte-check 0 ошибок, 0 предупреждений), `bun run lint`,
  `bun run test` — contract 278, lib 190, toasts 8, web 354, server 147; `bun run --filter
  @xtc-toaster/web build` собирается.
- kanalveschaniya: `typecheck`, `lint`, `bun test` — 81.
- iwwwanow_architecture: `bun test` 43, `bun run check` 52 правила, `bun run rules:index`,
  `bun run check:etalons` — 58 путей, 3 проекта.
- Ручной прогон UI не проводился: ни жесты editor после фазы 1, ни таймлайн (scrub, Ctrl+wheel, drag
  ключа и summary, клик-выбор, locked) — за владельцем.

## Подводные камни

- **`state_referenced_locally` — не шум.** svelte-check предупредил, что `data`/`view`/`setData` в
  литерале хука захвачены начальными значениями; это ровно та молчаливая потеря реактивности, о которой
  предупреждает `arch-nam-07`. Лечится аксессорами, а не `untrack`.
- **`scopeDirs` override заменяет ключ целиком**, а не дополняет: значение должно быть полным паттерном
  с braces. У `*.util.ts` такой же вид, поэтому риск был низким, но проверять нужно оба проекта.
- **Баррель `application` сохраняет потребителей.** `editor.store`, `groups.store`, `render.store`,
  `error-text.util` импортировали `Message`/`MessageParams` из `web/application` — после переезда их
  менять не пришлось; ломаются только импорты из `application/shared`.
- **Хук → компоненты — нежелательное направление.** Перенос порога в `utils` понадобился именно из-за
  этого: `hooks` не должен тянуть `components/controls`, хотя boundaries внутри presentation это пропустят.

## Остаток

- Фаза 5 — за владельцем: влить `chore/small-fixes`, выпустить `@iwwwanow/eslint-config` 1.8.0, поднять
  пин в web и `kanalveschaniya`, снять `scopeDirs` override и локальный `no-restricted-imports`, обновить
  пин плейбука в `packages/web/AGENTS.md`.
- Ручной прогон UI: жесты editor (фаза 1) и таймлайн (фаза 6).
- `actions-panel` и `animation-channels` — кандидаты на отдельную ревизию по `arch-nam-07`.
- Ничего не пушено.
