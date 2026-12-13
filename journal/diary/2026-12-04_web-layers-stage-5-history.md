# 2026-12-04 — веб-слои, этап 5: история поверх порта

Продолжение `2026-12-04_web-layers-stage-5-a-to-c.md` по плану `journal/backlog/2026-11-30_web-architecture.md`.
Класс `History` с состоянием ушёл из `application`: история стала портом с реализацией в `infrastructure`, store
зовёт юс-кейсы. Поведение не менялось. Коммит `2c69341`, не запушено.

## Сделано

- `application/repositories/history.repository.ts` — порт `HistoryRepository`: `canUndo` / `canRedo`, `record`,
  `undo`, `redo`, `settle`, `reset`; шаг — целое состояние тоста (`FlowRoot`), без строк.
- `infrastructure/repositories/in-memory-history.repository.ts` — `InMemoryHistoryRepository` вместо класса
  `History`, без рун: состояния хранятся строкой persist (`toSaved` / `fromSaved`), предел — 100 шагов, тот же
  алгоритм (`past` / `future`, одинаковое состояние — не шаг).
- `application/use-cases/history/` — `RecordStepUseCase` (читает `EditorRepository.flow` и просит записать шаг),
  `UndoUseCase` / `RedoUseCase` (берут состояние у порта, пишут редактор и фиксируют его через `settle`);
  у каждого свой тест на фейках портов.
- store: оба репозитория собираются рядом на уровне модуля, `Session` принимает `HistoryRepository` в
  конструктор; `canUndo` / `canRedo` — по-прежнему `$state`, их зеркалит `syncHistory`; `amendHistory` и
  `restartHistory` зовут `settle` / `reset` порта напрямую.
- `setFlow` больше не знает про undo (`stay` снят): import / clear — корень и без выделения; после undo / redo
  это делает `keepLevels` — чистит выделение уровней, которых больше нет, и держит вид на пути.
- `workspace.layout.svelte`: `recordHistory()` без аргумента — снимок по-прежнему считается для `save`.
- линтер: плоский `.ts` разрешён только в корне `use-cases/graph/`; `test-toasts.test.ts` переехал туда же
  (это тест правила toast-файла, не юс-кейс).

## Решения

- **Порт отдаёт состояние, а не строку.** `record` / `undo` / `redo` работают с `FlowRoot` — как
  `EditorRepository`; формат снимка (toast + позиции) остаётся делом адаптера. `application` не знает, что
  история вообще сериализуется, и юс-кейсы undo / redo действительно пишут редактор, а не возвращают текст.
- **`settle` — метод порта.** После undo редактор может прочитать состояние чуть иначе, чем в записанном шаге;
  фиксация применённого состояния текущим не даёт эху сохранения (300 мс) стать новым шагом и стереть redo.
  Это же поведение было у класса, просто переехало в адаптер и в юс-кейс.
- **`record-step` читает редактор сам.** Layout по-прежнему считает текст для `save` (эффект следит за
  `snapshot()`), а шаг записывается из `EditorRepository.flow` в момент срабатывания таймера. Состояние между
  планированием и срабатыванием не меняется: любая запись перезапускает эффект и таймер.
- **`settle` / `reset` — прямыми вызовами порта.** План называет три юс-кейса; `amendHistory` (раскладка после
  import / clear) и `restartHistory` (debug-тост / картинка) — действия store над сессией, а не правила тоста.
  Если понадобится, станут юс-кейсами вместе с DI.
- **`test-toasts.test.ts` переехал.** После снятия разрешения на плоский `.ts` в корне `use-cases/` он бы упал
  в линтере; по смыслу это тест `FromToastFileUseCase`, ему место в `graph/`.

## Подводные камни

- **Группа в тесте адаптера должна быть валидной.** `toSaved` пропускает тост через `toGraph`, а `fromSaved` —
  через `parseToastGraph`: группа без `groupInput` / `groupOutput` не парсится, и `undo` отдаёт `null`. В тесте
  группа собрана как в `tests/toasts`, с обоими узлами и связью.
- **Одинаковое состояние сравнивается строкой.** С `FlowRoot` на входе сравнивать объекты нельзя — каждая
  запись даёт новые массивы; адаптер сериализует тем же `toSaved`, что и persist.
- **`canUndo` / `canRedo` без рун.** Адаптер обычный класс, `$derived` на его геттер не реагировал бы; store
  зеркалит их в `$state` после каждого шага — как было.
- **Профиль headless-браузера помнит localStorage.** Второй прогон проверки поднялся с уже очищенным графом
  прошлого прогона; для чистого старта профиль удаляется перед запуском.

## Проверки

`packages/web`: `lint` — 0, `svelte-check` — 0, `bun test` — 298 pass (69 файлов), `vite build` — 0.
Корень: `typecheck` зелёный, `bun test` — contract 276, lib 190, toasts 8, web 298, server 132.

Браузер (headless chromium, dev-сервер): default-тост (5 узлов) → `clear graph` (2 узла) → пауза 700 мс →
Ctrl+Z вернул 5 узлов, undo недоступен, redo доступен → ещё 700 мс (сработало сохранение с эхом шага) —
redo по-прежнему доступен, новый шаг не появился → Ctrl+Shift+Z снова 2 узла → лишний redo ничего не меняет.
Кнопки undo / redo отражают `canUndo` / `canRedo` на каждом шаге.

## Остаток

- DI в `entrypoints/main.ts` (порты → юс-кейсы → store), затем `composition-root.ts` на этапе 6.
- Юс-кейсы поверх портов: `save-editor`, `load-editor`, `upload-image`, `render-frame`, `download-file`,
  `export-toast`.
- `session` всё ещё глобальный, компоненты импортируют его напрямую — этап 6 (пропсы + `editor.context.ts`).
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
