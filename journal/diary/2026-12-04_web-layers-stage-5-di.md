# 2026-12-04 — веб-слои, этап 5: DI в main.ts

Продолжение `2026-12-04_web-layers-stage-5-history-session-close.md` по плану
`journal/backlog/2026-11-30_web-architecture.md`. Сборка репозиториев и начального тоста переехала из
`editor.store.svelte.ts` в `entrypoints/main.ts`. Поведение не менялось.

## Сделано

- `entrypoints/main.ts` — composition root этапа 5: начальное состояние
  (`fromSaved(loadSaved()) ?? toFlow(toast2signac)`), общий `FlowRoot`, `InMemoryEditorRepository` и
  `InMemoryHistoryRepository` (оба смотрят на один тост — шаг истории это целое его состояние),
  `initSession(repository, history)` до `connect()` и `mount()`.
- `presentation/state/editor.store.svelte.ts` — больше не создаёт репозитории на уровне модуля. `session`
  стал `export let`, его собирает `initSession`; `Session` по-прежнему принимает порты в конструктор. Ушли
  импорты `toast2signac`, `fromSaved`, `loadSaved`, `InMemory*`, `toFlow` и тип `FlowRoot`; `toSaved` остался
  под `snapshot()` до юс-кейса `save-editor`, как и socket / upload / download.
- `journal/backlog/2026-11-30_web-architecture.md` — DI отмечен сделанным, остаток этапа 5 сузился до юс-кейсов
  поверх портов.

## Решения

- **Вариант (а): фабрика + модульный binding.** Проп до `WorkspaceLayout` сам по себе ничего не даёт: 32
  компонента импортируют `session` из `presentation` напрямую, и без `editor.context.ts` проп до layout
  оставляет их на глобальном binding'е — это работа этапа 6. Модульный `export let` + `initSession` меняет
  только точку сборки и не трогает компоненты.
- **`initSession`, а не `export const`.** ESM live binding: `main.ts` присваивает до mount, компоненты
  читают уже собранный `session`. Обычный `export let` в `.svelte.ts` компилируется без ограничений на
  переприсваивание (проверено `compileModule` до правки) — ограничение Svelte касается только `$state`.
- **Начальное состояние остаётся в `main.ts`, а не в infrastructure.** Это работа будущего юс-кейса
  `load-editor`; пока `main.ts` — единственная точка сборки, дублировать её в адаптере нечего.
- **Binding временный.** Комментарий в store и план фиксируют: этап 6 собирает `Session` в
  `composition-root.ts` и передаёт пропом, `initSession` и `export let` удаляются.

## Подводные камни

- **Компоненты читают `session` при инстанцировании, не на уровне модуля.** Module-level `<script module>` с
  `session` в проекте нет, поэтому присваивание до `mount` безопасно; иначе порядок импортов дал бы
  `undefined`.
- **HMR.** `editor.store.svelte.ts` и `main.ts` не принимают обновление, Vite делает полную перезагрузку —
  `session` собирается заново, полусобранного состояния не остаётся.
- **CDP: `Input.dispatchKeyEvent` с `type: "keyDown"` не дошёл до `svelte:window`** (undo не сработал), с
  `type: "rawKeyDown"` — дошёл. Для проверок клавиатуры в headless использовать `rawKeyDown` + `keyUp`.
- **Профиль headless-браузера помнит localStorage** — для чистого старта брать новый `--user-data-dir`.

## Проверки

`packages/web`: lint 0, svelte-check 0, 298 тестов, vite build 0. Корень: `typecheck` зелёный.
Headless chromium (dev-сервер, сервер на :3000): default-тост — 5 узлов → `clear graph` двумя кликами —
2 узла → Ctrl+Z — снова 5, undo недоступен, redo доступен; ошибок и исключений в консоли нет.

## Остаток

- Юс-кейсы поверх портов: `save-editor` / `load-editor` (плюс порт persist — уносят `toSaved` / `fromSaved` /
  `loadSaved` / `save` из store и `workspace.layout.svelte`), затем `upload-image`, `render-frame`,
  `download-file`, `export-toast`. Временная политика линтера для импортов infrastructure из store и layout
  снимается вместе с ними.
- Этап 6: `session` пропсами и `editor.context.ts`, `composition-root.ts`, `entrypoints/debug.entrypoint.ts`.
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
- Изменения этой сессии не закоммичены.
