# 2026-12-05 — веб-слои, этап 7: закрыт в репозитории, сессия

Этап 7 (`journal/backlog/2026-11-30_web-architecture.md`) в этом репозитории закрыт: package-проверки,
community-плагины вместо локальных правил и lint в CI закоммичены, дерево чистое, не запушено (публикует
git-sync). Из код-пунктов плана остались только стрелки клавиатуры — решает владелец, делаем отдельной
сессией; prettier для svelte в conform и `<leader>in` — dotfiles (`iwwwanow_private`), не здесь.
Детали линтера и подводные камни — `journal/diary/2026-12-05_web-layers-stage-7.md`.

## Состояние

- Ветка `refactor/architecture`, четыре коммита поверх `8e86dd4`, все подписаны `id_ed25519`:
  - `20bc9b0` — `import-x/no-extraneous-dependencies` по `src/<layer>/package.json`;
  - `7d341f0` — community-плагины (`eslint-plugin-check-file`, `boundaries/dependencies`,
    `import-x/no-internal-modules`) вместо `packages/web/eslint/`; плагин и оба локальных правила удалены;
  - `865c597` — lint в CI: корневой `bun run lint`, `Dockerfile` `test`-этап
    `typecheck && lint && test`, job в `release.yml` — «Typecheck, lint & test»;
  - `95be50d` — план: результат исследования стрелок и открытые решения.
- Проверки этой сессии: web — lint 0, svelte-check 0/0, 321 тест (77 файлов), `vite build` 0; корень —
  typecheck / lint / test зелёные (contract, lib, toasts, web 321, server 132); `docker build --target
  test .` собран и прошёл — ровно вход CI. Поведение линтера сверено 10 пробниками (см. дневник этапа 7).
- Документация актуальна: `packages/web/AGENTS.md` (раздел «Линтер»), план (этап 7, разделы про имена /
  баррели / пакеты / CI), `planning.md`, `CLAUDE.md` (команды и описание `docker build --target test .`).

## Что стоит помнить

- `check-file` матчит имя без последнего расширения (`add-key.use-case.ts` → `add-key.use-case`) —
  скоупы в конфиге без `.ts`/`.svelte`; `folder-match-with-fex` требует glob и в ключе, и в значении
  (`@(main).ts`, `@(src)/`).
- Глобальный паттерн имён — allowlist: файл без известного скоупа — ошибка. Плоские модули корня
  `use-cases/graph/` (`flow-graph`, `link`, их тесты) выписаны в конфиге по именам — новый плоский файл
  там правит конфиг (видимый `TODO` этапа 5).
- `no-internal-modules` не умеет «баррель, если он есть»: правило опирается на то, что у каждой
  директории `presentation`/`infrastructure` есть `index.ts` (сегодня так). Новая директория без
  барреля сделает свои файлы недостижимыми — это осознанно.
- `boundaries/dependencies` в 7.x заменил `entry-point` / `external`: точки входа — `fileInternalPath:
  "index.ts"`, пакеты — `checkAllOrigins: true` + `module.origin/source`. Тесты — свои блоки конфига:
  направление и пакеты свободны, баррели остаются.
- Стрелки: встроенный нюдж xyflow (`NodeWrapper.onKeyDown` → внутренний `moveSelectedNodes`, 1 px /
  Shift 4 px) меняет только копию пропа `nodes` и наружу ничего не отдаёт — позиция теряется при любой
  следующей записи в репозиторий. Поэтому это не «новая фича», а починка уже видимой, но теряемой.

## Остаток

- Стрелки через `move-nodes` (подробный план — этап 7 в `journal/backlog/2026-11-30_web-architecture.md`):
  перехват `Arrow*` в редакторе (не в полях и не в `Slider`), дельта к `session.selectedNodes`, запись
  через `session.moveNodes` (тот же `MoveNodesUseCase`, что у `onnodedragstop`), `disableKeyboardA11y`,
  pure-хук «клавиша → дельта» + тест, headless-проверка (3×`→`, позиция переживает перезагрузку и undo).
  Открыто у владельца: шаг 1/4 или 1/10; двигать по выделению или по фокусу; серия нажатий — один шаг
  undo или каждый отдельно.
- Dotfiles: prettier для svelte в conform, убрать `<leader>in` — другой репозиторий.
- Ресерч `paramOf` vs `paramSources` из этапа 7 — не трогали.
