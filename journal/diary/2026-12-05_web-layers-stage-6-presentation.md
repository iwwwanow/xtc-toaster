# 2026-12-05 — веб-слои, этап 6: presentation и entrypoints

Закрытие этапа 6 по плану `journal/backlog/2026-11-30_web-architecture.md`: сборка уехала в `composition-root.ts`,
глобального `session` больше нет — store идёт пропсами до `Editor`, а в поддереве xyflow живёт в контексте.
Поведение не менялось. Не закоммичено (в рабочем дереве также этап 5: persist, DI и порты).

## Сделано

- `src/composition-root.ts` — `composeSession()`: адаптеры портов (`LocalStoragePersistRepository`,
  `InMemoryEditorRepository`, `InMemoryHistoryRepository`, `HttpImageUploadRepository`,
  `WsRenderSocketRepository(wsUrl(location))`, `BrowserFileDownloadRepository`), начальный тост
  (`LoadEditorUseCase` ?? `toFlow(toast2signac)`) и сам `Session`. Больше ничего не знает, какой адаптер
  за портом.
- `entrypoints/main.ts` — mount + `connect()` + `applyDebug()`; всё, что было после mount (`?toast=`,
  `DEBUG_IMAGE`, `restartHistory`), переехало в `entrypoints/debug.entrypoint.ts` функцией
  `applyDebug(session)`.
- `Session` экспортируется из store (`export class Session`), `session` и `initSession` удалены. Store приходит
  пропом: `main.ts` → `app.entrypoint.svelte` → `<WorkspaceLayout {session}>` → `<Editor {session}>`; панели
  Editor получают его пропсами (`NodeMenu`, `ActionsPanel`, `ConnectionPanel`, `GroupPanel`, `SelectionToolbar`).
- `presentation/state/editor.context.ts` — `setEditorSession` / `getEditorSession` с приватным `Symbol`;
  Editor кладёт store в контекст, компоненты, которые xyflow инстанцирует сам (`nodeTypes`, `edgeTypes`),
  берут его оттуда: 25 компонентов узлов, `edges/wire.component.svelte` и `controls/slider.component.svelte`
  (Slider используется только внутри узлов — проп тянулся бы через два десятка вызовов без пользы).
- `AGENTS.md`, план и `planning.md` обновлены.

## Решения

- **`composeSession()` отдаёт `Session`, а не зависимости.** Сборка заканчивается store'ом: порты → юс-кейсы →
  store — одно место, `entrypoints` не собирает ничего.
- **Debug — функция, а не импорт-сайд-эффект.** `applyDebug(session)` получает store аргументом; `main.ts`
  вызывает её после mount, порядок «debug-тост → картинка» остался в одном файле.
- **Пропсы до `Editor`, контекст ниже.** Выше xyflow компоненты наши — проп проходит явно (граница
  «Граница ответственности» в плане). Ниже компоненты инстанцирует xyflow по `nodeTypes`/`edgeTypes` — пропсов
  там нет, поэтому контекст; панели — дети Editor, им проп.
- **`getEditorSession()` бросает без контекста.** Ошибка в месте использования вместо `undefined` где-то
  в derived; компонент вне Editor — ошибка программиста.
- **`setEditorSession(untrack(() => session))`.** Одна сессия на страницу; контекст держит этот экземпляр,
  подмена не предполагается.

## Подводные камни

- **`state_referenced_locally`.** `setEditorSession(session)` читает проп при инициализации — `svelte-check`
  ругается предупреждением; снимается `untrack`, как и в остальных местах, где нужен начальный снимок.
- **`nodeTypes` не принимают пропсы.** Узлы и связи монтируются xyflow'ом внутри `SvelteFlow`; контекст
  доходит до них по дереву компонентов, поэтому `setEditorSession` в `Editor` достаточно.
- **`?toast=degas` больше нет** — тост переименован давно; для headless-проверки берётся `all-nodes`
  (9 узлов) или `animation`.
- **Сохранение ждёт 300 мс** (`workspace.layout.svelte`): проверка «перезагрузил — граф на месте» должна
  дать таймеру сработать до навигации, иначе открывается предыдущий тост.

## Проверки

`packages/web`: lint 0, svelte-check 0 ошибок / 0 предупреждений, `bun test` — 321 pass (77 файлов), `vite build`
0. Корень: `typecheck` зелёный, `bun test` — contract / lib / toasts / web 321 / server 132, падений нет.

Headless chromium (CDP, dev-сервер + сервер на :3000, `DEBUG_IMAGE`): default-тост — 5 узлов, 4 связи,
картинка в output; панели на месте (controls, menu, selection, version), ошибок в консоли нет; подпись Slider
`deviation coefficient, 0–1` — узел получил store из контекста; меню узлов рисует категории. `?toast=all-nodes` →
9 узлов (debug-тост импортирован); перезагрузка без query → те же 9 (persist через `composeSession`).
`?toast=broken-cycle` → подпись `the graph loops`, граф не заменён. `?toast=animation` → картинка отрендерилась,
кнопка `render gif` активна (store и порт сокета через пропсы).

## Остаток

- Закоммитить этапы 5 и 6 — всё в рабочем дереве, не запушено; решение о коммите — за владельцем.
- Этап 7: `import-x/no-extraneous-dependencies` по `package.json` слоёв, community-плагины вместо локальных
  правил линтера, prettier для svelte в conform, `<leader>in`.
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
