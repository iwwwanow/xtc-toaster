# 2026-12-07 — сервер под профиль `service`: хранилище и юс-кейсы

Фаза 6 плана `iwwwanow_architecture/journal/plans/2026-12-07_playbook-v1.4-and-service.md`. Ветка
`refactor/server-storage-use-cases` (6 коммитов), влита в `master` и запушена без PR. Ручной прогон
на живом сервере прошёл: upload → рендер → gif с прогрессом → отдача файла.

## Сделано

**`packages/server` — `application`:**

- контракты `repositories/uploads.repository.ts` (`save` / `load` / `list` / `remove`) и
  `repositories/animations.repository.ts` (`createJob` / `framePath` / `removeFrames` / `removeFile` /
  `find` / `listLeftovers`);
- порты `ports/image-info.port.ts` (формат и размеры из байтов), `ports/animation-assembly.port.ts`
  (кадры → gif/mp4, туда же `AnimationLength`), `ports/clock.port.ts`;
- юс-кейсы классами: `save-upload` (формат и мегапиксели через `ImageInfo`, запись через репозиторий,
  `imageId` аргументом), `export-animation` (job → кадры → сборка через порт → удаление кадров),
  `cleanup-uploads` (TTL uploads + брошенные последовательности), `find-animation`, `render`
  (`RenderUseCase`).

**`packages/server` — `infrastructure`:** `FsUploadsRepository` (квота и правило одной записи за раз —
в адаптере, `list` отдаёт id/size/mtime), `FsAnimationsRepository` (имена кадров, регулярка имени
файла, `listLeftovers` с mtime), адаптеры `LibImageInfoAdapter`, `LibAnimationAssemblyAdapter`,
`SystemClockAdapter`. `loadUpload` остался свободной функцией: её в `LoadImage` подключает
`render.worker.ts`.

**Тонкие входящие:** `createUploadHandler` (только разбор multipart, лимит тела и `crypto.randomUUID`),
`ws.transport` (порт `RenderFrame` + юс-кейс экспорта, url собирает транспорт), `server.transport`
(отдаёт то, что вернул `find-animation`). Сборка репозиториев, адаптеров, юс-кейсов и расписание
очистки — в `src/index.ts`; `mkdir` uploads тоже там.

**Тесты:** `tests/harness.ts` собирает сервер так же, как `src/index.ts`, — `server.test.ts` и
`prod.test.ts` идут через него. Юнит-тесты новых юс-кейсов на фейках; тесты репозиториев — на классах.

**`@iwwwanow/eslint-config` `1.6.0`** (ветка `feat/service-subareas` в плейбуке, влита, релиз CI):
суб-области `infrastructure` — `presentation`, `adapters`, `workers`, `repositories`, `db`,
`localization`, `shared` — `exclusive`-элементы границ со своими политиками, до общего
`infrastructure`; баррель слоя, `entrypoints`, `composition` и тесты видят суб-области через их
баррели. Заодно `arch-bnd-01` — `Enforced by: eslint-plugin-boundaries (web, service)`.
`packages/server` на `1.6.0` (было `1.3.1`); `packages/web` не трогал — `web.js` не менялся.

## Решения

- **id-порт серверу не нужен.** `imageId` делает входящий адаптер, `save-upload` принимает его
  аргументом: `crypto` в `application` не попадает, отдельный `id.port.ts` ничего не покупает.
- **`clock.port.ts` — сверх плана.** Сравнение «старше TTL» — правило сценария, а `Date.now()` в
  `application` запрещён `bnd-03`; порт и `SystemClockAdapter` — ровно тот путь, который правило и
  называет. Без него TTL уехал бы в репозиторий, то есть правило спряталось бы в адаптере.
- **`framePath` — в контракте репозитория, не в порту сборки.** Имена кадров диктует lib
  (`sequenceFrameName`), но `application` в lib не ходит: путь кадра отдаёт адаптер, сборка читает
  ту же последовательность через lib.
- **`find` отдаёт байты и content-type, а не `Bun.file`.** Иначе `Bun` протёк бы в контракт, а путь
  файла — в транспорт. Цена: клип читается в память на запрос (гиф на 48 кадров — единицы МБ).
- **Провал уборки не подменяет ошибку.** В `export-animation` удаление файла и кадров — best-effort:
  клиент должен получить `GraphError` от рендера, а не `EACCES` от `rm`. Остатки добирает
  `cleanup-uploads`.
- **Заметка в дневник, не в код:** `upload.too_large` несёт `megapixels: UPLOAD_MAX_MEGAPIXELS * 0.5`,
  а текст в web — «max ≈ {megapixels} MB»; лимит тела (10 MB) показывает «1 MB». Приехало из старого
  кода, не правил (вне фазы 6).

## Подводные камни

- **`@boundaries/elements` и `db`.** Без элемента `db` импорт `presentation → db` проходил бы как
  «тот же слой»; добавил `db` седьмой суб-областью.
- **Проверка новых правил до релиза.** Публикация конфига — только с `master`, поэтому гонял
  `eslint.probe.config.js` в `packages/server` (потом удалён) на локальном `service.js`: чистый lint и
  падение на временном `import … from "../../workers"` из `presentation`.
- **Класс вместо функции — `uc-01`.** `render` и `renderAnimation` были функциями; перевёл в
  `RenderUseCase` / `ExportAnimationUseCase`, отступление `arch-uc-01` из `AGENTS.md` снято.
- **`bun.lock`** для `1.6.0` — `bun add` с `NODE_AUTH_TOKEN=$(gh auth token)`.

## Проверки

`iwwwanow_architecture`: `rules:index` (50), `check`, `bun test` (42), `check:etalons` — зелёные; CI на
`master` — success, тег `v1.6.0`, пакет опубликован. `xtc-toaster`: `bun run typecheck`,
`bun run lint`, `bun run test` — 955 тестов (contract 278, lib 190, toasts 8, web 332, server 147),
`bun run lint` в сервере уже на конфиге `1.6.0`. Вручную: `POST /api/images` → id и размеры,
ws `render`, ws `render-animation` с прогрессом 1/3…3/3, `/api/animations/<name>.gif` → 200
`image/gif`, чужое имя → 404, папка кадров после экспорта удалена.

## Остаток

- **Фазы 7–9:** таймауты upload 30 с / render 60 с / экспорт 120 с без кадра; `id.port.ts` для пяти
  юс-кейсов web; распил `animation-node.component.svelte` на три роли.
- **Ручной прогон UI** после фаз 5 и 7–9: в браузере после фазы 5 не проверялось.
- `.env`/README не менялись: новых переменных нет, `UPLOADS_TTL_HOURS` и `UPLOADS_MAX_TOTAL_MB`
  читаются там же, в `src/index.ts`.