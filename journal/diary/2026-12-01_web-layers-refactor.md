# 2026-12-01 — раскладка packages/web по слоям: линтер, направление, animation

Продолжение `journal/diary/2026-11-30_web-layers-refactor.md` (этапы 0–1). План —
`journal/backlog/2026-11-30_web-architecture.md`. Ветка `refactor/architecture`: `origin/refactor/architecture`
на `f76033b`, локально впереди на 4 — `0f5f430`, `a51ece8` (планирование), `ea24c72` (этап 3),
`4f89ca0` (доки этапа 3). Этапы 0–3 закрыты, этап 3 ждёт ревью; следующий — 4
(`layers` / `delay` / `history` / `graph` / `groups`).

## Сделано

- **Этап 2** (`475166e`, `8555d8c`) — flat eslint: локальные `file-name` (кебаб-кейс + скоуп по
  дереву) и `import-boundaries` (баррели, в `application` только контракт, xyflow type-only), плюс
  `svelte/base`. 33 нарушения были прямыми импортами `session`; переведены на `../../state` (32 файла)
  и `../controls` (один).
- **Направление зависимостей** (`787b041`) — community `eslint-plugin-boundaries` 7.4.5
  (`boundaries/dependencies`) и `eslint-import-resolver-typescript` 4.4.5. Политика: `entrypoints` →
  все три слоя, `presentation`/`infrastructure` → `application`, `application` → только себя. Тесты
  исключены; `presentation` → `infrastructure` пока разрешён двум файлам — `editor.store.svelte.ts` и
  `workspace.layout.svelte` (`TODO` этапа 5–6).
- **Слои-пакеты** (`787b041`) — `src/<layer>/package.json`: `web/<layer>`, `private`, `type: module`,
  зависимости слоя. Импорты в `entrypoints` — по имени (`web/presentation`); резолв —
  `tsconfig.json` `paths` (с этапа 3 нативно в Vite 8, `vite-tsconfig-paths` снят — см. ниже).
- **Планирование** (`0f5f430`) — релиз сдвинут на 07.12 (сначала рефактор и ручные тесты), `groups`
  отмечен `[x]`, спринт 7 продолжается, добавлен пункт «web: architecture by layers» со статусом
  этапов 0–2 и следующими 3–7.

## Решения и подводные камни

- Кастомные резолверы не понадобились: межслойные импорты идут в баррели `index.ts`, `.svelte` через
  слои не импортируются; `paths` читают все — tsc, svelte-check, ESLint-резолвер, Bun и Vite (в Vite 8
  нативно, `vite-tsconfig-paths` снят на этапе 3).
- `web/application` — не workspace-пакет: Bun отвергает такой `name` («not a valid install folder
  name»), поэтому имена работают только через `paths`, а `package.json` — метаданные и задел под
  `import-x/no-extraneous-dependencies`.
- `baseUrl` в `tsconfig` не нужен и в TS 7 даёт warning; `paths` работают без него.
- `no-extraneous-dependencies` берёт ближайший `package.json`, type-импорты по умолчанию не проверяет —
  поэтому xyflow в `application` (`import type`) ему пока не мешает. Правило отложено (этап 7).
- Локальные `file-name` / `import-boundaries` остались; перенос на community-плагины записан в
  planning (этап 7).

## Проверки

`lint` — 0, `svelte-check` — 0, web `bun test` — 235 pass, `vite build` — 0, `bun install` — без
изменений. Dev-сервер после перехода на `web/presentation` не перезапускали; в браузере UI не
открывали — только сборка, типы, тесты и линтер. Dev оказался сломан — этап 3 ниже.

## Этап 3 — animation

`application/use-cases/animation/` — 18 юс-кейсов: класс с единственным публичным `execute`, файл
`<name>.use-case.ts` и тест рядом. `add-linked-track` вобрал `getLinkedTrackIndex` (приватный метод),
`frame-graph` — это `withoutAnimation`, `animated-params` — `hasAnimatedParams`. Хуки уехали в
`presentation/hooks/`: `track-groups`, `labels`, `key-drag`, `timeline`, `timeline-view`; им же достался
`delayRowLabel` (бывший `delayRowName`), строка группы — `paramRowLabel` (`trackLabel` — бывший
`trackName` — удалён 02.12 на ревью: потребителей не было).
`layerName` остался в `layers/`: `renameLayer` сравнивает имя с производным.

`index.test.ts` (569 строк) распилен: 18 `<name>.use-case.test.ts`, 5 `<name>.hook.test.ts` и
`delay.test.ts` под `withFreeRow`. Две проверки с групповым определением ушли из `groups.test.ts`:
`groups.test.ts` — тест `application`, импортировать хуки из `presentation` ему нельзя. Вместо них —
`exposedParams` там же, а подписи инстанса — в `labels.hook.test.ts` / `track-groups.hook.test.ts`
на собранном руками определении группы.

### Решения и подводные камни (этап 3)

- **dev-сервер был сломан, сборка — нет.** `web/presentation` из `app.entrypoint.svelte` не резолвился:
  у `vite-tsconfig-paths` фильтр импортёров по расширению — без `allowJs` в `tsconfig` это только
  `.[mc]?tsx?`, `.svelte` в него не попадает. `vite build` при этом был зелёным, так что сборка не
  доказывает, что dev работает, — dev проверять отдельно.
- Vite 8 резолвит `paths` нативно (`resolve.tsconfigPaths: true`); плагин снят вместе с зависимостью —
  `bun install` убрал `vite-tsconfig-paths`, `globrex`, `tsconfck`.
- `withKeys` — приватный метод в каждом юс-кейсе, который правит ключи (`add-key`, `remove-key`,
  `set-key-value`, `move-key`, `seed-track`): три строки × пять файлов вместо общего модуля, который
  пришлось бы экспортировать из барреля юс-кейсов. Сворачивается в сущность трека на этапе 4–5.
- Композиция юс-кейсов (`track-param` → `track-link` + `param-of`, `move-keys` → `move-key`,
  `add-linked-track` → `track-param` + `add-track`) помечена `TODO: пересмотреть композицию — юс-кейс должен работать
  только с портом`: пока все они принимают массивы аргументами, порты — этап 5.
- `param-of` vs `paramSources` (ресерч из «Не решено»): контрактный `paramSources` отдаёт `NodeId`, а
  подписям и `paramBoundsOf` нужен `FlowNode`, и граф пришлось бы собирать на каждый вызов. Сводить —
  только когда граф уже держит репозиторий, этап 5.
- Инстансы юс-кейсов — модульные `const` в компоненте и сторе (`const addKey = new AddKeyUseCase()`);
  в сторе две названы `removeTrackUseCase` / `seedTrackUseCase`, чтобы не путаться с методами `Session`.
  Этап 5 заменит их DI.
- Линтер перестал обходить `application/use-cases/index.test.ts` (файла больше нет), плоские `.ts` там
  теперь разрешены только модулям этапа 4.

### Проверки (этап 3)

`lint` — 0, `svelte-check` — 0, web `bun test` — 254 pass (34 тест-файла, было 235 в 11), `vite build` — 0,
корневой `bun run typecheck` — 0. Dev-сервер: страница, `app.entrypoint.svelte`, `animation-node`,
`delay-node`, `hooks`, `application` отдаются 200, в логе ошибок нет. Поведение в браузере не проверяли —
только загрузку модулей.

## Остаток

- **Этап 4** — `layers` / `delay` / `history` / `graph` / `groups` в юс-кейсы и `application/entities`
  (xyflow уходит из `application`).
- Этап 5 — порты, `EditorRepository`, DI в `main.ts`, переход A → C; снимет два временных исключения
  `presentation` → `infrastructure`.
- Этапы 6–7 — presentation/entrypoints, `composition-root.ts`, мелочи; в planning — перенос локальных
  правил и `no-extraneous-dependencies`.
- Ревью этапа 3 (`a51ece8..4f89ca0`, 70 файлов) разобрано 02.12. Правки: `AddLinkedTrackUseCase.execute`
  возвращает готовый `AnimationTrack[]` (`getLinkedTrackIndex` — приватный), store зовёт один юс-кейс;
  плоские `.ts` линтер разрешает только в корне `application/use-cases/` (иначе `animation/foo.ts`
  проходил молча); в `labels.hook.ts` вернули TODO про доменную сущность трека, `paramRowLabel` получил
  прямой тест. `trackLabel` удалён как мёртвый — тест про цепочку задержек остался у `delayRowLabel`.
  `withKeys` ×5 и место `timeline-end` оставлены как решено — к сведению.