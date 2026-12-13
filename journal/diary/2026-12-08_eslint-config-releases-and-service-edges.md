# 2026-12-08 — релизы eslint-config 1.8.0/1.8.1 и дырки профиля service

Закрыта фаза 5 плана `journal/plans/2026-12-08_web-architecture-cleanup.md`. Выпущены два релиза
`@iwwwanow/eslint-config`: `1.8.0` (правила из `chore/small-fixes`) и `1.8.1` (направления суб-областей
профиля `service`). xtc-toaster и `kanalveschaniya` на `1.8.1`, временные обходы сняты. Коммиты в
xtc-toaster и `kanalveschaniya` локальные, не пушены; плейбук запушен в `master` — там релиз идёт из CI.

## Сделано

- `iwwwanow_architecture`: `1.8.0` выпущен после того, как первый ран умер на push тега; `master`
  откатан к `72ab0b3` и запушен с `--force-with-lease`, повторный ран выпустил тег `v1.8.0`, GitHub
  Release и пакет.
- `df870f4` (`iwwwanow_architecture`, `master`) → `v1.8.1`: в политике `service()` добавлены четыре ребра —
  `repositories → db` (баррель), `adapters → localization` и `workers → localization` (баррели),
  `adapters → repositories` (баррель, тип `*.store.ts`), `localization → application` (баррель реестра).
  `service.test.js` переписан: ожидания плюс проверка, что `db` и `repositories` открыты именно
  баррелем; `docs/profiles/service.md` — абзац про направления суб-областей.
- `3c65b99` (xtc-toaster, `refactor/web-cleanup`) — web и server на `1.8.1`. Раньше, в `24ca901`: пины
  `1.8.0`, сняты `scopeDirs` override и локальный блок `no-restricted-imports` из
  `packages/web/eslint.config.js`, `packages/web/AGENTS.md` пинит версию плейбука.
- `d62b645` (`kanalveschaniya`, `master`) — `1.8.1`: `db/schema/index.ts` (баррель схемы), `db/index.ts`
  реэкспортирует `./schema` и соединения, шесть файлов (5 репозиториев + `telegram-resource-refs.store.ts`)
  берут таблицы из `../db`; локальный `scopeDirs` снят, `AGENTS.md` на v1.8.1.
- `ce177d1` (xtc-toaster) — план: фаза 5 закрыта, решения и номера коммитов.

## Решения

- **Профиль правится, а не проект.** Политика `service` с 1.6.0 расходилась с собственными правилами:
  без `repositories → db` не выполнить `arch-db-01` («SQL только в репозиториях», эталон импортирует
  схему из `db/`), без `adapters/workers → localization` — `arch-txt-01`, без `adapters → repositories` —
  `uc-05` (контракт `*.store.ts` живёт в `infrastructure/repositories`), без `localization → application` —
  `arch-txt-02`. Адаптация проекта означала бы дублировать SQL вне репозиториев и держать тексты в
  адаптере.
- **Схема БД — через баррель `db/index.ts`** (выбор владельца), а не глубоким путём к файлу схемы.
  `db/index.ts` реэкспортирует `./schema`, `db/schema/index.ts` — оба файла схемы. Цена: `openAppDb` и
  `openTelegramDb` тоже видны из барреля, и репозиторий технически может открыть своё соединение —
  это ловится только ревью, поэтому правило записано комментарием в `db/index.ts` и в самой политике.
- **`fix(eslint-config)` ради патча.** Изменение конфига расширяет права, но по смыслу чинит
  расхождение с правилами; `feat` дал бы `1.9.0`.
- **Web-профиль не трогали.** `localization → application` там тоже закрыто, но потребителя нет:
  web-эталон выводит ключи из своего json. Добавлять будем, когда появится проект, которому нужен реестр.
- **`app.db.ts` остаётся на прямом импорте схемы** (`./schema/app.schema`), иначе `index → app.db → index`.

## Проверка

- `iwwwanow_architecture`: `bun test` 43, `bun run check` 52 правила, `bun run rules:index`,
  `bun run check:etalons` — 58 путей, 3 проекта.
- `kanalveschaniya`: `typecheck`, `lint`, `test` — 81.
- xtc-toaster: `typecheck` (svelte-check 0/0), `lint`, `test` — web 354, server 147, `vite build`.
- Проба линтера в обоих профилях: `from "../db/app.db"` и `from "../localization/t.localization"` падают,
  `from "../db"` / `from "../localization"` проходят — `fileInternalPath` действительно режет.
- Ручной прогон UI не проводился: ни жесты editor (фаза 1), ни таймлайн (фаза 6).

## Подводные камни

- **Релиз привязан к SHA рана.** Первый ран `1.8.0` стартовал на коммите, который к шагу релиза уже
  исчез из `master` после force-push: релизный коммит успел лечь в `master`, а push тега упал с
  `missing necessary objects` — ни тега, ни пакета. Rerun привязан к тому же мёртвому SHA и отказывается
  («local branch master is behind the remote one»); лечится только новым коммитом в `master` или
  откатом `master` к коммиту без релизной правки и повторным прогоном.
- **GitHub Packages требует токен и на чтение.** `bun install` без `NODE_AUTH_TOKEN=$(gh auth token)`
  получает 401; `.npmrc` только указывает скоуп.
- **`fileInternalPath: "index.ts"` считается от корня элемента**: `db/schema/index.ts` — это
  `schema/index.ts`, баррелем `db` он не является. Вложенный баррель виден только изнутри `db`.
- **Политика `boundaries/dependencies` не различает type-only импорты.** `adapters → repositories`
  открывает и рантайм-импорт класса репозитория, а не только тип `*.store.ts`.

## Остаток

- Ручной прогон UI: жесты editor после фазы 1 и таймлайн (scrub, Ctrl+wheel, drag ключа и summary,
  клик-выбор, locked) — за владельцем.
- `actions-panel` (189) и `animation-channels` (170) — кандидаты на отдельную ревизию по `arch-nam-07`.
- Push: xtc-toaster (`refactor/web-cleanup`) и `kanalveschaniya` (`master`) — локальные, за владельцем.