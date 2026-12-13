# 2026-12-04 — веб-слои, этап 5: persist и save / load

Продолжение `2026-12-04_web-layers-stage-5-di.md` по плану
`journal/backlog/2026-11-30_web-architecture.md`. Запись редактора между перезагрузками стала портом с реализацией
в `infrastructure`, юс-кейсы `save-editor` / `load-editor` пишут и читают его. Поведение не менялось.

## Сделано

- `application/repositories/persist.repository.ts` — порт `PersistRepository`: `load(): FlowRoot | null`
  (целый тост или `null` — открывать по умолчанию), `save(flow: FlowRoot)`.
- `application/use-cases/editor/` — `SaveEditorUseCase` (читает `EditorRepository.flow`, отдаёт порту) и
  `LoadEditorUseCase` (возвращает тост порта); у каждого тест на фейках.
- `infrastructure/repositories/local-storage-persist.repository.ts` — `LocalStoragePersistRepository`:
  `load` / `save` держат `localStorage` и ключ `xtc-toaster:editor`, формат — тот же `toSaved` / `fromSaved`.
  `loadSaved` / `save` отдельными функциями удалены; добавлен `readSaved` — `fromSaved` с заполненными
  `groups` / `export` (`Flow` → `FlowRoot`).
- `in-memory-history.repository.ts` — свой приватный `read` снят, шаг читается тем же `readSaved`.
- `entrypoints/main.ts` — `const initial = new LoadEditorUseCase(persist).execute() ?? toFlow(toast2signac)`,
  `initSession(repository, history, persist)`; порт собирается здесь же, до mount.
- Store: `Session` принимает `PersistRepository` и собирает `SaveEditorUseCase`; `snapshot()` теперь отдаёт
  `FlowRoot`, а не строку; `save()` = `save-editor` + `recordHistory()` — тот же успокоившийся момент.
- `workspace.layout.svelte` — импорт `save` из infrastructure снят: эффект читает `session.snapshot()` ради
  подписки и по таймеру (300 мс) зовёт `session.save()`.
- Линтер: временная политика `presentation → infrastructure` для `workspace.layout.svelte` снята; у store она
  сузилась до socket / upload / download. `packages/web/AGENTS.md`, план этапа 5 и `journal/planning.md` обновлены.

## Решения

- **Порт отдаёт и принимает целый тост, а не строку.** Как у истории: формат, хранилище и проверки сохранённого —
  дело адаптера; `application` не знает ни про localStorage, ни про позиции узлов. `load` возвращает `FlowRoot`,
  поэтому нормализация `groups` / `export` ушла из `main.ts`.
- **Юс-кейсы — в `use-cases/editor/`.** Это правила редактора целиком (он переживает перезагрузку), а не
  графа или истории; соседние каталоги — по предметным областям.
- **`readSaved` — общий для persist и истории.** Оба читают один формат; приватная копия нормализации в
  `InMemoryHistoryRepository` больше не нужна.
- **Задержка записи осталась в presentation.** 300 мс — правило показа (не писать на каждый кадр), а не тоста;
  юс-кейс пишет сразу, когда его позвали.
- **`snapshot()` остался, но без сериализации.** Эффекту сохранения нужна подписка на всё состояние тоста
  (позиции, `export`, определения неоткрытых групп). Чтение `repository.flow` внутри `$effect` подписывает его
  на `$state.raw` репозитория; строка для этого больше не нужна.
- **Хранилище инжектится.** `LocalStoragePersistRepository(storage = localStorage)` с типом
  `Pick<Storage, "getItem" | "setItem">` — тест адаптера работает на `Map`, не трогая профиль браузера.

## Подводные камни

- **Эффект сохранения должен читать всё состояние.** Если оставить в нём только `dragging`, правка позиции,
  `export` или неоткрытой группы не перезапустит таймер. `session.snapshot()` возвращает новый объект каждый
  раз, но значение имеет не идентичность, а прочитанные сигналы репозитория.
- **`toSaved` валидирует тост** (`toGraph` → `parseToastGraph`). Раньше вызов был в теле эффекта и исключение
  ломало эффект; теперь запись в `try` адаптера — битое состояние просто не сохраняется (`editor not saved`).
- **Свежий профиль headless-браузера.** localStorage помнит прошлый прогон; для чистого старта — новый
  `--user-data-dir`.
- **`clear graph` — два клика** (первый взводит кнопку на 3 с). В CDP-проверке второй клик обязателен.
- **CDP-модификаторы.** `Ctrl+Shift` — это `modifiers: 10` (Ctrl 2 + Shift 8), а не 8: с 8 приходил только
  Shift, и Ctrl+Shift+Z не срабатывал. Клавиши слать `rawKeyDown` + `keyUp`.

## Проверки

`packages/web`: lint 0, svelte-check 0, `bun test` — 305 pass (71 файл, +7), `vite build` 0. Корень:
`typecheck` зелёный, `bun test` — contract / lib / toasts / web 305 / server 132, падений нет.

Headless chromium (dev-сервер, чистый профиль): default-тост — 5 узлов, через 800 мс в localStorage лежит тост
из 5 узлов с 5 позициями; `clear graph` двумя кликами → 2 узла, сохранение обновилось до 2 узлов и 2 позиций;
reload открывает сохранённый тост из 2 узлов, не default. Отдельным прогоном: clear → пауза 1.5 с → Ctrl+Z
вернул 5 узлов (undo недоступен, redo доступен) → Ctrl+Shift+Z снова 2 узла. Ошибок и исключений в консоли нет.

## Остаток

- Юс-кейсы поверх портов: `upload-image`, `render-frame`, `download-file`, `export-toast` (уносят socket / upload /
  download из store, вместе с ними снимается оставшаяся политика линтера).
- Этап 6: `session` пропсами и `editor.context.ts`, `composition-root.ts`, `entrypoints/debug.entrypoint.ts`.
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
