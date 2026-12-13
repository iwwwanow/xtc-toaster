# 2026-12-05 — веб-слои, этап 7: community-плагины вместо локальных правил

Вторая часть этапа 7 (`journal/backlog/2026-11-30_web-architecture.md`). Локальные правила
`xtc/file-name` / `xtc/import-boundaries` и весь `packages/web/eslint/` удалены, конфиг
`packages/web/eslint.config.js` собран из community-плагинов: `eslint-plugin-check-file`,
`eslint-plugin-boundaries`, `eslint-plugin-import-x`. Поведение проверок сохранено — сверено пробниками.
Первая часть (`import-x/no-extraneous-dependencies`) — отдельный коммит `20bc9b0`, не запушено
(публикует git-sync).

## Сделано

- `eslint-plugin-check-file@3.3.2` (точная версия, `bun add -d`). Конфиг — два правила:
  - `filename-naming-convention`: глобальный ключ `src/**/*` с паттерном-allowlist'ом — kebab-основа и
    один из известных скоупов; плюс ключи `src/presentation/components/nodes/*` и `panels/*` — в этих
    директориях файл обязан быть `<name>-node.component.svelte` / `-panel.component.svelte` (или
    `index.ts`). Файл без известного скоупа — ошибка, а не пропуск: правило проверяет только выбранные
    файлы, поэтому allowlist глобальный.
  - `folder-match-with-fex`: скоуп → директории (`*.entity.ts` → `**/application/entities/`,
    `*.use-case.ts` → `**/application/use-cases/**`, `*.repository.ts` → оба `repositories/`,
    `*.component.svelte` → `presentation/components/**`, `*.util.ts` → `presentation/**`,
    `main.ts` → `entrypoints/`, `composition-root.ts` → корень `src/`).
- `boundaries/dependencies` расширен: точки входа — `fileInternalPath: "index.ts"` в политиках
  направления (между слоями — только баррель слоя); пакеты — `checkAllOrigins: true` и
  `to.module.origin/source` (`application` — только `@xtc-toaster/contract`, остальным слоям — любой
  external / core). Тестам — отдельный блок: любой слой → любой слой через `index.ts`, любые пакеты.
- `import-x/no-internal-modules` — баррели директорий внутри `presentation` / `infrastructure`
  (`allow`: `**/presentation/**/index.ts`, `**/infrastructure/**/index.ts`, `**/application/**` —
  прямая композиция `application`, плюс `web/*`, `svelte/*`, `elkjs/**`, `**/*.css`).
- Тесты: те же правила имён, баррели через `no-internal-modules` и `boundaries/dependencies`; направление
  и пакеты свободны. `no-extraneous-dependencies`: исходники — `devDependencies: false`, тесты —
  `devDependencies` можно.
- lint в CI: корневой скрипт `bun run lint` (`bun run --filter '*' lint` — пакеты без скрипта
  пропускаются), `Dockerfile` `test`-этап — `bun run typecheck && bun run lint && bun run test`, job в
  `release.yml` — «Typecheck, lint & test».
- `AGENTS.md` (раздел «Линтер»), план (этап 7 и разделы про имена / баррели / пакеты), `CLAUDE.md`
  (команды, описание `docker build --target test .`).

## Решения

- **`check-file` — не одна проверка, а конфиг.** Плагин валидирует только то, что выбрано его
  паттернами; «скоуп обязан быть известным» выражается только глобальным allowlist'ом. «Скоуп живёт в
  своей директории» — отдельное правило `folder-match-with-fex`, таблица `SCOPE_DIRS`.
- **Плоские модули корня `use-cases/graph/` выписаны по именам** (`flow-graph`, `link`, их тесты):
  `folder-match` не умеет «в этой директории плоский файл, в остальных — нет», а allowlist глобальный.
  Новый плоский файл там теперь ошибка линтера — это и есть `TODO` этапа 5, только видимое.
- **`boundaries/dependencies` с `checkAllOrigins` вместо `boundaries/external`:** `external` в 7.x
  помечен deprecated и всё равно транслируется в политики `dependencies`; один rule на направление, точки
  входа и пакеты читается проще, чем три.
- **Тесты — отдельные блоки, а не `ignores`:** старое правило запрещало тестам глубокие импорты, и это
  поведение сохранено; свободно им было только направление. Первый блок (без тестов) держит направление,
  второй — только барьеры.

## Подводные камни

- **`check-file` матчит имя без последнего расширения** (`add-key.use-case.ts` → `add-key.use-case`,
  `x.component.svelte` → `x.component`). Поэтому скоупы в конфиге без `.ts` / `.svelte`; опция
  `ignoreMiddleExtensions` срезает по первой точке и для скоупов не годится.
- **`folder-match-with-fex` валидирует glob'ом и ключ, и значение** (`is-glob`): `main.ts` и `src/` не
  glob'ы — пишем `@(main).ts` и `@(src)/`.
- **`no-internal-modules` не знает «баррель, если он есть»**: allowlist — только `**/…/index.ts`,
  поэтому правило опирается на то, что у каждой директории `presentation`/`infrastructure` баррель есть
  (на 05.12 — есть у всех). Новая директория без `index.ts` сделает свои файлы недостижимыми — это
  осознанно, баррель и так правило плана.
- **`no-internal-modules` видит `svelte/reactivity`, `elkjs/lib/elk-api`, `web/presentation` и css** как
  «внутренние модули» — для этого `allow`: `svelte/*`, `elkjs/**`, `web/*`, `**/*.css`.
- **`web/*` в `no-extraneous-dependencies`** — не npm-пакет, а баррель слоя из `tsconfig.json` `paths`;
  помечен внутренним (`import-x/internal-regex: "^web/"`), иначе `entrypoints` ругались на
  `web/presentation`.
- **Пробники после переписывания**: 10 штук — файл без скоупа, скоуп не в своей директории, не-kebab,
  `foo.component.svelte` в `nodes/`, `main.ts` в `application/`, `composition-root.ts` в слое, плоский
  `helper.ts` в `graph/`; presentation → infrastructure, application → presentation, presentation → глубоко
  в application, application → `elkjs`, глубокий импорт в тесте, импорт в `<script>` svelte-файла. Все
  ловятся теми же сообщениями, что и до замены.

## Проверки

- `bun run --filter @xtc-toaster/web lint` — 0;
- `svelte-check` — 0 ошибок / 0 предупреждений; `bun test` — 321 pass (77 файлов); `vite build` — 0;
- корневой `bun run typecheck` / `bun run lint` / `bun run test` — contract / lib / toasts / web / server
  зелёные; `docker build --target test .` — проходит (тот же вход, что у CI).

## Остаток

- Этап 7: prettier для svelte в conform и `<leader>in` — dotfiles (`iwwwanow_private`), не этот репо;
  стрелки клавиатуры через `move-nodes` (`editor.component.svelte`, `TODO(владелец)`).
