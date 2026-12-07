# 2026-12-08 — типы `@iwwwanow/eslint-config` и чистка web-AGENTS

Две несвязанные правки в одну сессию. Сначала сжат `packages/web/AGENTS.md`: 187 строк / 18 КБ
→ 56 строк / 4.4 КБ (`b624184`). Потом в `iwwwanow/architecture` у `@iwwwanow/eslint-config`
появились типы — не руками, а генерацией из JSDoc в CI, выпущены `v1.7.0` и `v1.7.1`.
В тостере пакет поднят до `1.7.1`; два коммита остались локальными.

## Сделано

- `packages/web/AGENTS.md` — оставлены только правила, которые нельзя вывести из кода: направление
  слоёв, «данные меняет только репозиторий», развилка «файл тоста → репозиторий, показ → store»,
  `composition/` как место выбора реализаций, `import.meta.env` только в `src/config.ts`,
  односторонние пропсы xyflow, `application` импортирует только `@xtc-toaster/contract`, тест
  «юс-кейс или хук», скоупы имён, баррели, локализация. Убраны перечни юс-кейсов / сторов /
  компонентов, детали ESLint-плагинов (они в `eslint.config.js`), секунды дедлайнов, пауза 300 мс,
  стрелки, история `vite-tsconfig-paths`, устройство CI. Коммит `b624184`, запушен.
- `iwwwanow/architecture`, `packages/eslint-config`:
  - `tsconfig.build.json`: `allowJs`, `declaration`, `emitDeclarationOnly`, `rootDir: src`,
    `outDir: types`; `include: ["src/**/*.js"]`.
  - `exports` каждого входа получили `types` → `./types/*.d.ts` перед `default`; `files: ["src", "types"]`.
  - `types/` в `.gitignore` (артефакт сборки), скрипты `build:types` в пакете и `types` в корне
    (`bun run --filter @iwwwanow/eslint-config build:types`).
  - CI: check-джоб после тестов собирает типы и кладёт `types/` артефактом; release-джоб забирает
    артефакт и ничего не устанавливает.
  - Коммиты `0101fd7` (ручные `.d.ts`), `16f7f4e` (генерация), `366492e` (артефакт вместо install
    в release); теги `v1.7.0`, `v1.7.1`.
- Тостер: `@iwwwanow/eslint-config` в `packages/web` 1.4.0 → 1.7.1, в `packages/server`
  1.6.0 → 1.7.1; `bun install` с `NODE_AUTH_TOKEN=$(gh auth token)`. Коммиты `92a2b22` (1.7.0)
  и `948bf7b` (1.7.1) — локальные, не запушены.

## Решения

- **Типы из JSDoc, а не руками.** Пакет — чистый `.js` без сборки, но JSDoc в исходниках уже полный
  (`@typedef`/`@property`, `@param`, `@returns`). `tsc --allowJs` читает JS, `emitDeclarationOnly`
  выписывает `.d.ts` из JSDoc: единственный источник истины, ручная синхронизация двух мест исчезает.
  `checkJs` не нужен — проверка тел не требуется, только вывод объявлений.
- **Артефакт, а не коммит.** Сгенерированные `.d.ts` не лежат в git: репозиторий остаётся
  source-only, а `files` в `package.json` включает `types/` в тарбол (allowlist сильнее `.gitignore`).
- **В release-джобе нет install.** npm 11 в `npm version` строит arborist-дерево по `node_modules`
  и падает на bun-симлинках (`Link.matches` → `target` null, npm/cli#9459). Зависимости ставит
  только check-джоб (`bun install --frozen-lockfile`, npm `bun.lock` не читает), типы приезжают
  артефактом. `prepack` не годится по той же причине — npm-хук снова упёрся бы в bun-layout.
- **AGENTS.md — правила, не описание кода.** Всё, что можно прочитать в файлах или в
  `eslint.config.js`, из документа убрано; осталось то, что решает, где писать код.

## Проверка

- `iwwwanow/architecture`: `bun test` — 42 теста, `bun run check` — 50 правил, оба зелёные;
  `bun run types` кладёт три `.d.ts`; `npm pack --dry-run` показывает `types/*.d.ts` в тарболе;
  пробный `tsc --strict` внутри пакета резолвит `web` / `service` / `naming` с типами.
- CI: `v1.7.0` — run `47914361674` (успех); первая попытка `v1.7.1` — `47916266309` (падение
  `npm version`); после правки — `47916617380` (успех), тег `v1.7.1`.
- Тостер: `bun run lint`, `bun run typecheck` (svelte-check 0 ошибок), пробный `tsc` в
  `packages/web` резолвит импорты с типами; в распакованном тарболе `1.7.1` есть `types/`.

## Подводные камни

- **`TS7016` был только редакторным.** `eslint.config.js` не входит в `include` tsconfig веба,
  поэтому `lint` и `typecheck` его не проверяют; ругался LSP. После установки типов ошибка уходит
  только после `:LspRestart` — ts-сервер держит старый резолв.
- **npm + bun `node_modules` несовместимы.** `npm version`/`npm install` в дереве, поставленном
  bun (`node_modules/.bun/...`, нет `.package-lock.json`), падают на `Link.matches`. Отсюда запрет
  на install в release-джобе.
- **`--allowJs` без `checkJs` достаточно.** Декларации выводятся из JSDoc, тела не проверяются;
  опечатка в `@property {strng}` молча даст `any`, поэтому JSDoc всё же надо держать в порядке.
- **GitHub Packages требует токен и на чтение.** Без `NODE_AUTH_TOKEN` `bun install` новую версию
  не скачает; токен берётся из `gh auth token` (`gho_…` хватает).

## Остаток

- Тостер: коммиты `92a2b22` и `948bf7b` не запушены (`master` ahead 2). CI/release на них ещё
  не гонялся.
- `1.7.0` в тостере был промежуточным: `92a2b22` и `948bf7b` можно слить в один `chore` при push.
- README `eslint-config` не упоминает, что типы собираются из JSDoc в CI и `types/` не в git.
- Ручной прогон UI человеком из прошлой записи не сделан — к этой сессии не относится.