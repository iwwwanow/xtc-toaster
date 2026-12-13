# 2026-12-05 — веб-слои, этап 5: порты upload / render / файлов

Закрытие этапа 5 по плану `journal/backlog/2026-11-30_web-architecture.md`: последние импорты
`presentation → infrastructure` ушли, store больше ничего не знает про сокет, загрузку и файлы. Поведение
не менялось. Не закоммичено.

## Сделано

- Порты и адаптеры: `image-upload.repository.ts` (`upload(file)` → id; `HttpImageUploadRepository`),
  `render-socket.repository.ts` (`connect(handlers)`, `render(graph)` / `renderAnimation(graph)` → id запроса;
  `WsRenderSocketRepository` — бывшие `connectSocket` + `wsUrl`), `file-download.repository.ts`
  (`save(blob, extension)`; `BrowserFileDownloadRepository` — `outputFileName` + клик по ссылке).
- Юс-кейсы `use-cases/editor/`: `upload-image` (id в input-узел корня), `render-frame` (граф кадра на сервер),
  `download-file` (байты + формат; им же скачивается гифка экспорта), `export-toast` (тост-файл через
  `ToToastFileUseCase` + порт). У каждого тест на фейке.
- Store: `RenderSocketRepository` в конструкторе — `connect()` и `renderAnimation()` зовёт сам; кадр шлёт
  `RenderFrameUseCase`; `upload()` / `download()` / `exportToast()` — через юс-кейсы. `UPLOAD_ERRORS` остался
  подписью в store. `initSession` принимает объект зависимостей (`SessionDependencies`), `main.ts` собирает
  три адаптера и сокет на `wsUrl(location)`.
- `base64ToBlob` переехал в `presentation/state/rendered.util.ts` (тест рядом); в адаптере файлов остались
  `outputFileName` и клик. Временная политика линтера для `editor.store.svelte.ts` снята; `AGENTS.md`, план и
  `planning.md` обновлены.

## Решения

- **Store держит порт сокета, кадр идёт через юс-кейс** (выбор владельца). Соединение и экспорт анимации —
  UI-состояние store (`connected`, `serverUnavailable`, `exporting`) и его цикл: прогресс, скачивание, ошибка.
  Граф кадра — его derived (`frameGraph`: `FrameGraphUseCase` + `graphAtFrame`); `render-frame` отправляет
  готовый граф и отдаёт id. Порт, который store зовёт напрямую, — не исключение: так же он зовёт
  `settle` / `reset` истории.
- **Id запроса выдаёт адаптер.** Один счётчик на renders и экспорты; store держит последние id и по ним
  отбрасывает устаревшие ответы. Протокол (`ClientMessage` / `ServerMessage`) остался в `contract`,
  разбор сообщений — в адаптере.
- **Порт upload отдаёт только id.** `width` / `height` ответа никто не читает.
- **`UPLOAD_ERRORS` — presentation.** Код отказа (`too-large`, `unsupported-format`) — исключение адаптера;
  текст для пользователя — подпись, ей не место в `application`.
- **`base64ToBlob` — presentation.** Store делает object url для `<img>`; пока кодек лежал в `infrastructure`,
  последний импорт туда оставался бы ради двух строк.
- **`download-file` принимает формат.** Им скачивается и png рендера, и gif / mp4 экспорта (расширение — из
  url сервера); имя файла остаётся делом адаптера.

## Подводные камни

- **`Blob.type` в bun** приходит как `application/json;charset=utf-8` — в тесте сравнивать вхождением.
- **`ImageId` в контракте — uuid.** Придуманный id в тесте падает на `toGraph` (`Invalid UUID`).
- **Кнопка экспорта на default-тосте выключена** (`animatedParams` — нет ключей): headless-проверка берёт
  `?toast=animation`.
- **Скачивание в headless.** Адаптер зовёт `URL.revokeObjectURL` сразу после клика — проверка перехватывает
  `createObjectURL` / `revokeObjectURL` и держит blob, иначе `fetch` по url уже не работает.
- **`SocketFactory` в конструкторе адаптера** — порт тестируется на фейковом сокете без браузера.
- **Загрузка без input-узла** ничего не пишет: юс-кейс сначала проверяет, что input в корне есть.

## Проверки

`packages/web`: lint 0, svelte-check 0, `bun test` — 321 pass (77 файлов, +16), `vite build` 0. Корень:
`typecheck` зелёный, `bun test` — contract / lib / toasts / web 321 / server 132, падений нет.

Headless chromium (dev-сервер + сервер на :3000, чистый профиль, `DEBUG_IMAGE`): картинка ушла в input
(`imageId` в сохранённом тосте), png пришёл в output; `download png` →
`xtc-toaster_20261205-182057.png`, 44 946 байт; `export toast` → `...182057.json`, version 1, 5 узлов,
`imageId: null`; `.txt` вместо картинки → подпись `png or jpeg only`, картинка на месте; `?toast=animation` →
`render gif` 24 / 24 кадра → `xtc-toaster_20261205-182118.gif`, 620 558 байт, ошибок нет. В консоли — только
ожидаемый `upload failed` для отклонённого файла.

## Остаток

- Закоммитить этап 5 (persist, DI и порты) — всё в рабочем дереве, не запушено; решение о коммите — за владельцем.
- Этап 6: `session` пропсами и `editor.context.ts`, `composition-root.ts`, `entrypoints/debug.entrypoint.ts`.
- Стрелки клавиатуры через `move-nodes` — отдельным заходом, решает владелец.
