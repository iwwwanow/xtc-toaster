# 2026-12-06 — бэклог плейбука, web-часть

Взяли `journal/backlog/2026-12-06_playbook-fixes.md`: четыре web-пункта закрыты, `packages/server`
оставлен отдельной сессией (решение владельца). Заодно в плейбуке (`iwwwanow_architecture`) появилось
правило локализации — без него заводить `{lang}.localization.json` было не по чему. Ветка
`refactor/architecture`, коммиты поверх `832d022`, не запушено.

## Сделано

- `615835e` — тест всех тест-тостов уехал из `src/application/use-cases/graph/` в `packages/web/tests/`
  (`arch-uc-08`), `PLAIN` из `eslint.config.js` удалён, `tsconfig` включает `tests/**/*.ts`.
- `322eec8` — `import.meta.env` читается один раз: `src/config.ts`, `loadConfig()`; конфиг идёт
  `composeApp(config)` → `buildPresentation(..., config)` → `Session`, а также `isDebugMenu(config)` /
  `applyDebug(session, config)`. Версия и dev-ссылка `?menu` теперь приходят в UI из конфига
  (`Session.appVersion`, `Session.menuHref`), панели больше env не трогают.
- `974afe4` — все пользовательские строки `presentation` в
  `presentation/localization/en.localization.json` (плоские ключи), `localization.util.ts` с
  `t(key, {params})`, `localization.util.test.ts` (ключи и плейсхолдеры всех локалей, неиспользуемый
  ключ); `txt-01` в плейбуке переписан, `nam-01` получил скоуп `*.localization.json`, web-профиль — группу `txt`.
- `f4363bb` — `editor.store.svelte.ts` (1095 строк) стал фасадом `Session` (406 строк) над под-сторами:
  `flow` (репозиторий, уровень, выделение, вид xyflow, drag), `graph` (derived-граф, значения на
  playhead), `playback`, `renderStore` (сокет, последний кадр, ошибка), `export`, `io` (сохранение,
  upload, import/clear), `groupStore`, `edits`, `animation` (треки). API `session.*` не менялся.

## Решения

- **Локализация — файл на локаль, а не один общий.** Плейбук требовал «один файл»; владелец задал
  нейминг `presentation/localization/{en,ru}.localization.json`, правило в architecture обновлено.
  Сейчас только `en`, тест сравнивает все найденные локали — `ru` появится без правок загрузчика.
- **Ошибки из `application`/сервера не локализуются.** `ToastFileError.message` и сообщения рендера
  показываются как есть: чтобы их перевести, ошибке нужен код, а не текст. Записано исключением в `txt-01`.
- **Фасад + под-сторы, а не новый API.** UI продолжает звать `session.*`; под-сторы зовут друг друга через
  фасад. Альтернатива (`session.playback.*` в компонентах) потребовала бы править ~34 файла ради смены
  формы вызова.
- **`tests/` пакета — не `src/`.** Вне `src` тест не проверяется линтером имён (это ок для интеграционного),
  `tsconfig` расширен, `bun test` подхватывает автоматически.

## Подводные камни

- **`loadConfig(import.meta.env)` не типизировался**: `Env & ProcessEnv & ImportMetaEnv` не имеет общих
  полей с `AppEnv`. Решение — `loadConfig(env: AppEnv = import.meta.env as AppEnv)` в самом `config.ts`;
  entrypoint зовёт `loadConfig()`.
- **`state_referenced_locally`**: `const version = session.appVersion` в `<script>` даёт предупреждение
  Svelte. `$derived(session.appVersion)` снимает.
- **`import.meta.env` в `presentation`** больше нет; `vite.config.ts` `define` не менялся.
- **Новый файл в корне `src`** (`config.ts`) требует правки allowlist имён: `config` в `ANY_NAME` и
  `"@(config).ts": "@(src)/"` в `SCOPE_DIRS`. Без этого lint красный.
- **`this.session` в инициализаторах полей** под-стора: TS2729 «used before its initialization» (поля
  инициализируются до тела конструктора). Обход — поле `store` + геттер `session`, читается лениво.
- **`instanceOf` — из `@xtc-toaster/contract`, не `application`**; `AnimatedParamsUseCase` — из `application`.
- **Имена полей `Session` конфликтуют с методами**: `render`, `download`, `upload`, `groups` пришлось
  развести (`renderStore`, `downloadPort`, `uploadPort`, `groupStore`), иначе фасад не собрать.
- **`$derived` ленивы**: под-сторы могут ссылаться друг на друга уже в конструкторе, порядок создания не
  важен; но любое нетерпеливое чтение в конструкторе — за пределами этой гарантии.

## Проверки

`packages/web`: `bun test` — 331 pass (80 файлов), `svelte-check` 0 ошибок / 0 предупреждений, lint 0,
`vite build` 0. Корень: `bun run test` (web 331, server 132), `typecheck`, `lint` — зелёные;
`docker build --target test .` собран и прошёл — ровно вход CI. В браузере UI после распила store **не
проверялся**: unit-тесты `Session` не покрывают, нужен ручной прогон `/`, `?menu`, `?toast=<name>`,
undo/redo и экспорт.

## Остаток

- **`packages/server` под профиль `service`** — следующим заходом: сейчас функции вместо классов с
  `execute`, `node:path`/`fs` в `application`, нет `domain/`, `composition/`, `config.ts`/`logger.ts`,
  `main.ts`; после — service-эталон плейбука. Это большая сессия: DI, порты, адаптеры, репозитории,
  тесты рядом.
- **Плейбук в `iwwwanow_architecture`**: ветка `fix/rules-review-2026-12-06` содержит только коммит
  локализации (`4f533da`); остальной план `journal/plans/2026-12-06_playbook-fixes.md` (проверки скриптов,
  формулировки, профили) не делали — работали по toaster.
- **Перевод ошибок** `application`/сервера — только после кодов ошибок; отдельная задача.
- **Ручная проверка UI** после распила store — не заменяет CI, но нужна.
- `ToastFileError` по-прежнему строка; при появлении `ru` импорт-ошибки останутся английскими.
