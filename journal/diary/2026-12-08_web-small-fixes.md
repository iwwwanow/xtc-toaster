# 2026-12-08 — ревизия web: мелкие правки (фаза 3)

Продолжение ревизии web после фаз 1–2: закрыта фаза 3 плана
`journal/plans/2026-12-08_web-architecture-cleanup.md` — `MenuItem` в presentation, чистые юс-кейсы
стали функциями `application/shared`, константы у владельцев, `presentation/utils/`, межслойные
импорты через алиасы. Ветка `refactor/web-cleanup`, шесть отдельных коммитов, не пушено.

## Сделано

- `33510e2` — `MenuItem`, `groupItem`, `itemGroup` из `application/entities/menu-item.entity.ts`
  переехали в `hooks/node-menu.hook.ts`; `MenuNodeType` остался в application, сам файл сущности
  переименован в `menu-node.entity.ts` (пункта меню в нём больше нет). Потребители — `edits.store`,
  `editor.store`, `flow.store`, `menu-drop.hook`, `node-menu-panel` — берут их из `../hooks`.
- `dab1b84` — сняты устаревшие TODO: `add-track`, `wire.component`, `labels.hook`, `render.store`;
  у пункта про уведомление о рендере в `journal/planning.md` убран указатель «TODO».
- `b389b32` — `ParamOfUseCase`, `TrackLinkUseCase`, `TrackParamUseCase` стали функциями
  `paramOf` / `trackLink` / `trackParam` в `application/shared/*.util.ts` (вариант B), тип `ParamOf`
  там же, тесты переехали рядом с кодом. `add-linked-track` и `move-keys` остались юс-кейсами,
  их TODO по композиции сняты; 8 `new` в сторах/хуках/компонентах и `connect-link` перешли на функции.
- `bbee321` — `RENDER_TIMEOUT_MS` в `render.store.svelte.ts`, `EXPORT_TIMEOUT_MS` в
  `export.store.svelte.ts`; `deadline.util.ts` — только механизм, без бизнес-констант.
- `37fbbd7` — `deadline.util.ts`, `rendered.util.ts`, `message.util.ts` → `error-text.util.ts`
  (`errorText`) в `presentation/utils/` с баррелем; `state/index.ts` их больше не экспортирует,
  импорты обновлены; `flow-view.util.ts` остался в `state/`.
- `d1a319d` — межслойные относительные импорты в `infrastructure` и `composition` переведены на
  `web/application` / `web/infrastructure`; 13 тестов `application`, импортивших свой баррель,
  перешли на прямые импорты соседних директорий; локальный блок `no-restricted-imports` в
  `packages/web/eslint.config.js` (те же паттерны и сообщение, что в `web.js` 1.8.0).

## Решения

- **Файл сущности переименован, а не оставлен с одним типом.** `menu-item.entity.ts` после переезда
  экспортировал только `MenuNodeType` — имя перестало соответствовать содержимому; `menu-node.entity.ts`
  читается по типу, история файла сохранена через `git mv`.
- **Локальный `no-restricted-imports` повторяет будущее правило 1.8.0**, а не расширяет его: паттерна
  `../**/application` достаточно — проверено, что ESLint 10 ловит и `../application` из `composition`,
  и глубокий `../../../../application` в `.svelte`. После релиза 1.8.0 блок снимается в фазе 5, регрессии
  не будет.
- **Тесты `application` — прямые импорты соседних директорий**, а не алиас: `nam-04` запрещает баррель
  слоя на самого себя (замкнул бы цикл), тесты подчиняются тем же правилам, что и код.

## Проверка

- По репозиторию `bun run typecheck`, `bun run lint`, `bun run test` — зелёные: contract 278, lib 190,
  toasts 8, web 354, server 147. `bun run --filter @xtc-toaster/web build` собирается.
- Правило алиасов проверено вручную: временный `.ts` в `composition` с `../application` и временный
  `.svelte` в `components` с `../../../../application` дают ошибку `no-restricted-imports`; файлы удалены.
- `packages/server` не трогали; ничего не пушено.

## Подводные камни

- **Алиас есть только на точный баррель.** `web/application`, `web/infrastructure`, `web/entrypoints` —
  ровно путь к `index.ts`; `web/application/entities` tsconfig не разрешает. Глубокий импорт в слой
  запрещён и `no-internal-modules`, и алиасом не обходится.
- **`errorText` больше не виден из `state/index.ts`.** Компоненты (`output-node`,
  `selection-toolbar-panel`) и сторы (`io`, `render`, `export`) берут его из `../utils`/`../../utils`;
  при новых потребителях не искать в `state`.
- **Стор → баррель хуков.** `edits.store` теперь тянет `itemGroup`/`MenuItem` из `../hooks`; рантайм-цикл
  не появляется, потому что `editor.hook` и `menu-drop.hook` держат только `import type { Session }`
  (типовой импорт стирается). Новый рантайм-импорт состояния в хук может замкнуть `state → hooks → state`.
- **`trackParam`/`paramOf` — функции, не классы.** Искать `new TrackParamUseCase` в новом коде бессмысленно;
  вызовы — `trackParam(nodes, edges, nodeId, trackId)`.

## Остаток

- Фазы 4–6 плана не начаты. Следующая — фаза 4: `application/shared/message.util.ts` →
  `application/localization/message.localization.ts` + баррель, временный `scopeDirs` override в
  `packages/web/eslint.config.js` и тот же переезд в `kanalveschaniya` (`refactor/localization-contract`),
  затем эталон `arch-txt-02` и `check:etalons` в `iwwwanow_architecture`.
- Фаза 5 — релиз 1.8.0 и пин конфига (владелец), фаза 6 — список компонентов-кандидатов на хуки.
- Ручной прогон UI после фазы 1 — за владельцем.
