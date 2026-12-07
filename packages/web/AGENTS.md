# packages/web — architecture rules

Правила — плейбук [`iwwwanow/architecture`](https://github.com/iwwwanow/architecture) v1.5.0,
профиль `web`. Отступлений нет; подробности и текущий план — `docs/backlog/2026-11-30_web-architecture.md`.

## Слои и направление вызовов

```
components → (store | use case)
store      → use case | repository | port
use case   → repository | port (application) → repository | adapter (infrastructure)
```

- **Данные меняет только репозиторий.** Юс-кейс их не хранит и не мутирует: читает через порт,
  считает, просит записать. Запросы идут через порт так же, как команды.
- Store держит репозиторий или порт сам, когда правило — его UI-состояние: шаги истории (`settle` / `reset`),
  соединение с сервером и прогресс экспорта анимации. Правило тоста (что попадает в файл) — за юс-кейсом; граф одного
  кадра — derived store'а (`frameGraph`), `render-frame` его отправляет.
- xyflow получает узлы и связи односторонними пропами (`flowNodes` / `flowEdges`, `FlowView`), своего
  массива у него нет: каждое его изменение приходит событием (`onnodedragstop`, `ondelete`, `onconnect`,
  `onreconnectend`) и пишется юс-кейсом. Пока жест идёт, позиции живут только в копии xyflow — в
  репозиторий не пишутся.
- Клавиатура: встроенные стрелки xyflow выключены (`disableKeyboardA11y`). `Arrow*` ловит `onkeydown` в
  `WorkspaceLayout` рядом с Ctrl+Z (мимо полей и `Slider`), двигает `session.selectedNodes` и пишет
  `move-nodes` — иначе позиция осталась бы в копии пропа и потерялась.
- Состояние редактора (`nodes`, `edges`, `groups`, `export`) принадлежит `EditorRepository`.
  Store в `infrastructure/presentation` держит только UI-состояние (playhead, открытая группа, выделение, drag)
  и derived-данные. `infrastructure/presentation/state/editor.store.svelte.ts` — фасад `Session` для ui; состояние
  разложено по под-сторам рядом: `flow` (репозиторий, уровень, выделение, вид xyflow), `graph`
  (derived-граф и значения на playhead), `playback` (playhead, play), `renderStore` (сокет,
  последний кадр и ошибка), `export`, `io` (файлы и замена графа), `groupStore`, `edits`,
  `animation` (треки). Под-сторы зовут друг друга через фасад; API `session.*` плоский.
- Сборка — в `src/composition/` (arch-bnd-05): `infrastructure.module.ts` выбирает адаптеры, `application.module.ts`
  считает начальный тост, `presentation.module.ts` строит `Session`, `root.module.ts` — `composeApp(config)`
  (infra → application → presentation). `entrypoints/main.ts` только монтирует страницу, зовёт `connect()`
  и debug (`entrypoints/debug.entrypoint.ts`). `import.meta.env` читается один раз в `src/config.ts`
  (`loadConfig()`), дальше конфиг идёт аргументом: `composeApp(config)` → `Session` (версия, ссылка
  `?menu`), `isDebugMenu(config)`, `applyDebug(session, config)`. Глобального `session` нет: `main.ts`
  отдаёт его пропом `app.entrypoint.svelte` → `<WorkspaceLayout {session}>` → `<Editor {session}>`,
  панели Editor — тоже пропсами; компоненты, которые инстанцирует xyflow (`nodeTypes`, `edgeTypes`) и
  `Slider` внутри них, берут store из контекста — `infrastructure/presentation/state/editor.context.ts`
  (`setEditorSession` в Editor, `getEditorSession` в компонентах).
- `application` импортирует только `@xtc-toaster/contract`. xyflow, elkjs, `@xtc-toaster/toasts`,
  `node:*` — в `infrastructure` или тестах.

## Три вещи, которые легко спутать

| | слой | что это | данные |
|---|---|---|---|
| `application/repositories/editor.repository.ts` | application | репозиторий: интерфейс, объявленный под юс-кейсы | нет |
| `infrastructure/repositories/in-memory-editor.repository.svelte.ts` | infrastructure | реализация репозитория, живое состояние тоста | да — тост |
| `infrastructure/presentation/state/editor.store.svelte.ts` | infrastructure/presentation | view model: UI-состояние и derived для рендера | да — UI |

Правило выбора: попадает в файл тоста или в картинку — репозиторий; описывает только то, как сейчас
смотрим и чем управляем — store. UI-состояние может быть входом юс-кейса (кадр для `frame-graph`),
но не хранится в нём.

Второй репозиторий — `application/repositories/history.repository.ts`: шаги undo / redo, каждый — целое состояние
тоста (`FlowRoot`). Реализация — `infrastructure/repositories/in-memory-history.repository.ts` — хранит шаги
строкой persist и решает, что состояние не изменилось (`record` → `false`); `settle` фиксирует применённое
состояние текущим. Store зеркалит только `canUndo` / `canRedo` для кнопок.

Третий репозиторий — `application/repositories/persist.repository.ts`: редактор переживает перезагрузку. `load` отдаёт
целый тост (или `null` — открывать по умолчанию), `save` принимает целый тост; формат и хранилище —
дело адаптера (`local-storage-persist.repository.ts`). Юс-кейсы — `save-editor` / `load-editor`; пауза
300 мс перед записью — `infrastructure/presentation` (`workspace.layout.svelte`).

Ещё четыре — то, что редактор берёт у сервера, у браузера и у платформы: порты `application/ports/*.port.ts` с адаптерами
`http-image-upload.adapter.ts`, `ws-render-socket.adapter.ts`, `browser-file-download.adapter.ts`,
`crypto-id.adapter.ts`:

- `image-upload.port.ts` — `upload(file)` → id картинки на сервере. Юс-кейс `upload-image` пишет id в
  input-узел корня; отказ сервера и молчание (30 с) — исключение, подпись для него — `infrastructure/presentation`
  (ключ отказа из `error.ts` или `store.uploadFailed`);
- `render-socket.port.ts` — `connect(handlers)` и два запроса, `render(graph)` / `renderAnimation(graph)`;
  id запроса выдаёт адаптер, ответ приходит под тем же id. Кадр шлёт `render-frame`; соединение и экспорт
  анимации store ведёт сам — это его UI-состояние (`connected`, `serverUnavailable`, `exporting`).
  Открытый сокет — не ответ: молчание рендера ограничено 60 с, экспорта — 120 с между кадрами
  (`deadline.util.ts`, arch-rel-05);
- `file-download.port.ts` — `save(blob, extension)`; имя файла (`xtc-toaster_<YYYYMMDD-HHmmss>.<ext>`) —
  дело адаптера. Юс-кейсы — `download-file` (png рендера, gif / mp4 экспорта) и `export-toast` (тост-файл);
- `id.port.ts` — `generate()` → новый id ноды, группы или связи; адаптер — `crypto.randomUUID()`. Порт в
  конструкторе у пяти юс-кейсов (`create-node`, `group-selection`, `ungroup`, `create-instance`,
  `leave-copies-behind`), платформенного дефолта в `application` нет (arch-bnd-03).

## Юс-кейс или хук

> **Юс-кейс** — правило тоста: нарушишь — изменится файл тоста или картинка.
> **Хук** — правило показа и управления: пиксели, подписи, порядок каналов, жест мышью, playhead.
> Проверка: понадобится ли правило серверу или другому клиенту? Да — `application`, нет — `infrastructure/presentation`.

## Юс-кейс

- один класс = один публичный `execute`; связанные шаги — приватные методы;
- репозиторий или порт приходит в конструктор, тест подменяет его фейком;
- тест рядом: `<name>.use-case.test.ts`, один файл на юс-кейс;
- образцы — `application/use-cases/animation/` (18 юс-кейсов), `use-cases/layers/` (7),
  `use-cases/groups/` (8), `use-cases/graph/` (15: правила связей, toast-файл, `empty-flow`,
  `create-node`, `move-nodes`, `delete-nodes`, `unlink`, `connect-link`), `use-cases/history/`
  (`undo`, `redo`, `record-step`), `use-cases/editor/` (`save-editor`, `load-editor`, `upload-image`,
  `render-frame`, `download-file`, `export-toast`),
  `use-cases/delay/` (`with-free-row`); подписи и меню —
  `infrastructure/presentation/hooks/labels.hook.ts` и `node-menu.hook.ts`; модель редактора —
  `application/entities/*.entity.ts`, без типов xyflow (компоненты берут `ViewNodeOf` из
  `infrastructure/presentation/state/flow-view.util.ts`); маппинг тост ↔ модель — `application/mappers/flow.mapper.ts`,
  чистые помощники — `application/shared/*.util.ts`; геометрия нарисованных связей —
  `infrastructure/presentation/components/links.util.ts`.

## Имена файлов

`kebab-case.scope.ext`: `.entity.ts` (модель редактора в `application/entities/`), `.use-case.ts`,
`.component.svelte`, `.layout.svelte`, `.store.svelte.ts`,
`.context.ts`, `.repository.ts`, `.port.ts`, `.adapter.ts`, `.hook.ts` / `.hook.svelte.ts`,
`.mapper.ts` (маппинг форматов, `application/mappers/`), `.module.ts` (сборка, `composition/`),
`.util.ts` (чистый помощник: `infrastructure/presentation/` или `application/shared/`, без рун),
`.localization.json` (тексты, `infrastructure/localization/`, файл на локаль),
`.entrypoint.ts` / `.entrypoint.svelte` (точка входа). Без скоупа — `index.ts`, `main.ts` и
`config.ts` (корень `src/`).

## Тексты

Пользовательские строки — только из `infrastructure/localization/` (`arch-txt-01`):
`en.localization.json` с плоскими ключами `actions.downloadPng`, `t.localization.ts` с
`t(key, params)` (`{name}` в шаблоне, отсутствующее значение — исключение),
`t.localization.test.ts` — ключи и плейсхолдеры всех локалей совпадают, ни один ключ не забыт.
Сообщения об ошибках сервера и общих правил приходят как `{ key, params? }` из реестра
`@xtc-toaster/contract` (`error.ts`); ui переводит их через `errorText`/`t` (`arch-txt-02`).

## Баррели

- баррель на директорию, импорт снаружи — только через него;
- между слоями — только `application` / `infrastructure`; `infrastructure/presentation` — суб-область
  внутри `infrastructure` (`../../application`);
  внутри `infrastructure` — `index.ts` суб-области. `application` компонует свои модули
  напрямую: баррель замкнул бы цикл (`TODO` этап 4–5);
- компонент — это default-экспорт, поэтому в барреле явно:
  `export { default as AnimationNode } from "./animation-node.component.svelte";`
  (`export *` default не отдаёт).

## Линтер

`bun run --filter @xtc-toaster/web lint` — `packages/web/eslint.config.js`, только community-плагины
(с этапа 7; локальные правила `xtc/file-name` / `xtc/import-boundaries` сняты). Проверяет:

- имена — `eslint-plugin-check-file`: `check-file/filename-naming-convention` — kebab-case и известный
  скоуп по всему `src/`, в `nodes/` и `panels/` дополнительно `-node` / `-panel`; глобальный паттерн
  работает allowlist'ом, поэтому файл без известного скоупа — ошибка, а не пропуск. Файлы в
  `tests/` пакета (интеграционные, вне `src/`) линтер не проверяет;
  `check-file/folder-match-with-fex` — скоуп → директории: `*.entity.ts` только в
  `application/entities/`, `*.use-case.ts` — в `application/use-cases/`, `*.repository.ts` —
  `application/repositories/` и `infrastructure/repositories/`, `*.port.ts` — в `application/ports/`,
  `*.adapter.ts` — в `infrastructure/adapters/`, `*.mapper.ts` — в `application/mappers/`,
  `*.module.ts` — в `composition/`, `*.component.svelte` — в `infrastructure/presentation/components/`,
  `*.util.ts` — в `infrastructure/presentation/` или `application/shared/`, `main.ts` — в `entrypoints/`.
  Паттерны `check-file` матчатся на имя без последнего
  расширения (`add-key.use-case`), поэтому скоупы в конфиге без `.ts` / `.svelte`;
- направление зависимостей и точки входа — `eslint-plugin-boundaries` (`boundaries/dependencies`):
  `entrypoints` → `composition` → `infrastructure`/`application`, `infrastructure` → `application`,
  `application` → только себя. `composition` — единственное место, где выбираются реализации
  (arch-bnd-05); слои его не импортируют. Импорт между слоями идёт через баррель слоя
  (`fileInternalPath: "index.ts"`), внутри
  `infrastructure` — через `index.ts` суб-области: это `import-x/no-internal-modules`
  (разрешены `**/infrastructure/**/index.ts`; `application`
  компонует модули напрямую, поэтому `**/application/**`);
- пакеты — там же, `boundaries/dependencies` с `checkAllOrigins`: `application` импортирует только
  `@xtc-toaster/contract` (xyflow в нём больше нет с этапа 4 — компоненты берут узел в терминах xyflow из
  `infrastructure/presentation/state/flow-view.util.ts`), остальным слоям — любой external / core; и
  `import-x/no-extraneous-dependencies` по ближайшему `package.json`, то есть по
  `src/<layer>/package.json`: слой импортирует только то, что объявил, включая type-only импорты
  (`includeTypes`; xyflow ушёл из `application` на этапе 4). `devDependencies` слоя — тестовые
  (`@xtc-toaster/toasts`-фикстуры): исходники их импортировать не могут, тесты могут. `web/*` —
  внутренние (баррели слоёв из `tsconfig.json` `paths`), их направление проверяет
  `boundaries/dependencies`;
- тесты — имена и баррели проверяются как у всех, направление и пакеты свободны: свои блоки
  `boundaries/dependencies` (любой слой → любой слой через `index.ts`) и `no-extraneous-dependencies`
  с `devDependencies`. Резолвер — `eslint-import-resolver-typescript`.

Слой — пакет: `src/<layer>/package.json` (`web/<layer>`, `private`, `type: module`, зависимости слоя).
У `infrastructure/presentation` свой `package.json`: svelte, xyflow и uiu нужны суб-области, а не
всему `infrastructure`.
В `entrypoints` импорт по имени слоя (`web/infrastructure`), имена резолвятся через `tsconfig.json`
(`paths`) — нативно в Vite 8 (`resolve.tsconfigPaths`). `vite-tsconfig-paths` снят 01.12: он не резолвил
пути из `.svelte`-файлов (импортёр `.svelte` поддерживается только с `allowJs`), и dev-сервер не находил
`web/infrastructure` в `app.entrypoint.svelte`.

Временно открыто, отмечено `TODO` в конфиге: прямые импорты внутри `application` (этап 4–5).
В CI lint идёт через `docker build --target test .` — после typecheck, до тестов (`bun run lint` в корне).
