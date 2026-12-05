# 2026-12-05 — плейбук архитектуры и composition в web

Начали с вопроса, как зафиксировать правила, по которым сделан рефакторинг `web`, а закончили новым
репозиторием `iwwwanow/architecture`, миграцией `packages/web` на `composition/` и скиллом аудита.

## Что сделано

- **Репозиторий `iwwwanow/architecture`** (`~/Projects/iwwwanow_architecture`): 47 правил, статус
  `draft`, 10 групп — `boundaries`, `use-cases`, `state`, `naming`, `reliability`, `texts`, `data`,
  `docs`, `testing`, `releases`. Плюс `docs/scope.md` (только личные проекты), `structure.md`,
  `process.md`, `adoption.md`, профили `web` / `service` / `lib`.
- **Проверка правил**: `bun run check` — формат ID, поля, статусы, соответствие группы файлу,
  сгенерированный индекс, относительные ссылки. Индекс — `docs/rules/index.md`.
- **Релиз**: semantic-release, `master` → тег и GitHub Release. Первый релиз — `v1.0.0` (без
  предыдущего тега semantic-release всегда выпускает 1.0.0). Добавлены `@semantic-release/changelog`
  и `@semantic-release/npm` (`npmPublish: false`), чтобы со следующего релиза были `CHANGELOG.md` и
  версия в `package.json`.
- **Скилл `architecture-audit`**: канонический — `iwwwanow_architecture/skills/architecture-audit/SKILL.md`,
  глобальная копия в `~/.agents/skills/architecture-audit/` только ссылается на него. Проверяет проект
  по правилам, делит находки на «безопасно / рискованно / не чинить / правило устарело», пишет отчёт в
  `docs/backlog` проекта и готовит промпт на исправление; отдельный режим — аудит самого плейбука.
- **Миграция `packages/web`** (коммит `284af4f`, запушен в `refactor/architecture`):
  `composition-root.ts` заменён на `src/composition/` — `infrastructure.module.ts`,
  `application.module.ts`, `presentation.module.ts`, `root.module.ts` (`composeApp()`), `index.ts` —
  баррель. `entrypoints/main.ts` только монтирует страницу и connect'ит сокет.
- **`uc-08`, вариант б**: `application/use-cases/graph/flow-graph.ts` → `application/mappers/flow.mapper.ts`,
  `link.ts` → `application/shared/link.util.ts`; исключения из линтера убраны.
- **Линтер**: добавлен элемент `composition`, политика `entrypoints → composition → слои`; скоупы
  `*.module.ts` → `src/composition/`, `*.mapper.ts` → `application/mappers/`; `*.util.ts` разрешён в
  `application/shared/`.
- **Документация**: `packages/web/AGENTS.md` ссылается на плейбук v1.0.0, профиль `web`, отступлений
  нет; `CLAUDE.md` (корень) обновлён под `composition/` и `mappers/`.
- **Корневой `~/.agents/AGENTS.md`**: раздел «Architecture playbook» — личные проекты следуют
  плейбуку, рабочие — своим конвенциям; проект пишет версию, профиль и отступления у себя.

## Решения

- **Порты — в `application`** (кто вызывает, тот и объявляет); `domain` владеет интерфейсом только
  если использует его сам. `kanalveschaniya` держит порты в `domain` — это отступление, не образец.
- **Юс-кейс — всегда класс с одним `execute`**, без фабрик. Фабрики в `kanalveschaniya` — отступление
  до рефакторинга.
- **Сборка — в `src/composition/`**: один модуль на слой, `root.module.ts` — `composeApp()`,
  `index.ts` — только баррель. `main.ts` читает конфиг, владеет lifecycle и сигналами. Модуль слоя —
  чистая функция `build<Layer>(inner, config)`, без синглтонов и сайд-эффектов при импорте.
- **Входящие и исходящие адаптеры различаются** даже на одной технологии (`telegram-bot` против
  `telegram-channel-cache`).
- **`composition/` — не слой**: ему можно импортировать все слои, слоям его импортировать нельзя.
- **`app.module.ts` не нужен**: корневую сборку держит `root.module.ts`, `index.ts` остаётся баррелем.

## Проверки

- `xtc-toaster`: typecheck (все пакеты), lint, тесты — web 323, server 132; всё зелёное.
- `iwwwanow_architecture`: `bun run check` — 47 правил, индекс и ссылки в порядке.
- CI `xtc-toaster` на `refactor/architecture` запущен после пуша; CI `architecture` — зелёный.

## Подводные камни

- Первый релиз semantic-release без тега — `1.0.0`, не `0.1.0`; зрелость задаёт статус правила, а не
  номер. Если нужен `0.x` — пересоздание тега на том же коммите, без перезаписи ветки.
- `@semantic-release/git` без `changelog`/`npm` нечего коммитить: версия в `package.json` и
  `CHANGELOG.md` не появлялись. Плагины добавлены, начнут работать со следующего релиза.
- Валидатор правил не проверяет, что cited-эталон существует и действительно следует правилу — это
  работа ревью, а не `check.ts`.
- Ссылки на файлы в правилах — текстовые пути (`xtc-toaster/...`), не markdown: линковка между
  репозиториями сломалась бы при переносе ветки.
- `check-file` матчит имя без последнего расширения; `PLAIN` в конфиге остался только для
  `use-cases/graph/test-toasts.test.ts`.
- Сервер `xtc-toaster` пока держит сборку в одном `src/index.ts` — это допустимый single-file корень;
  отдельный `composition/` там появится, когда появится что собирать.

## Остаток

- Ревью правил другим агентом: противоречия, логические несостыковки, эталоны — промпт передан в чат.
- `kanalveschaniya`: зафиксировать отступления (порты в `domain`, фабрики вместо `execute`) или
  отрефакторить; прогнать по нему скилл.
- Второй пакет `xtc-toaster` (`contract` или `server`) — первая проверка правил на другой природе кода.
- Решить, остаётся ли `v1.0.0` или пересоздать тег как `v0.1.0`.
