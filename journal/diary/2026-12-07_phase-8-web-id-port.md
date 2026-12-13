# 2026-12-07 — фаза 8: id через порт в web (`arch-bnd-03`)

Фаза 8 плана `iwwwanow_architecture/journal/plans/2026-12-07_playbook-v1.4-and-service.md`. Ветка
`refactor/web-id-port` (1 коммит) влита в `master` без PR и запушена (`67ff97b`). `application`
больше не знает `crypto.randomUUID`: id приходит из порта, реализация и выбор — в `infrastructure`
и `composition`.

## Сделано

- `application/ports/id.port.ts` — `generate(): string`; баррель портов.
- `infrastructure/adapters/crypto-id.adapter.ts` — `crypto.randomUUID()`, баррель адаптеров.
- `composition/infrastructure.module.ts` — `id: new CryptoIdAdapter()` в `InfrastructureModule`;
  `presentation.module.ts` передаёт `id` в `Session` (`SessionDependencies.id` → `session.idPort`).
- Порт в конструкторе пяти юс-кейсов: `create-node`, `group-selection`, `ungroup`,
  `create-instance`, `leave-copies-behind`. Параметры `newId` / `id = crypto.randomUUID()`
  из `execute` убраны; `create-instance` берёт id из порта, если его не передали (его зовёт
  `group-selection` со своим id).
- `edits.store` и `groups.store`: юс-кейсы с зависимостью перенесены из модульных констант в поля
  конструктора — им нужен `session.idPort`.
- Тесты: фейковый генератор (`{ generate: () => "n1" }`) в пяти файлах юс-кейсов и в трёх, где
  `CreateNodeUseCase` собирает фикстуры (`can-connect`, `insert-on-link`, `node-menu.hook`);
  ожидание uuid в `create-node` заменено на предсказуемый id.
- `packages/web/AGENTS.md` — четвёртый порт в списке; `journal/planning.md` — фаза 8 закрыта.

## Решения

- **Порт в конструкторе, не в `execute`.** Параметр с платформенным дефолтом — не инъекция
  (`bnd-03`), а тест шёл бы с настоящим генератором. Заодно `group-selection` собирает внутренний
  `CreateInstanceUseCase` тем же портом.
- **Фейки — локальные, без общего помощника.** Скоуп `helper` в `@iwwwanow/eslint-config` разрешён
  только в `infrastructure/shared/`, а юнит-тесты лежат рядом с кодом в `application`; общий фейк
  пришлось бы тянуть через слой.
- **`create-instance` сохранил явный id.** Инстанс, который делает `group-selection`, уже имеет id
  из того же порта; генерация «на месте» сломала бы связку instance ↔ level edges.

## Проверка

- `bun run typecheck`, `bun run lint`, `bun run test` — 961 тест (contract 278, lib 190, toasts 8,
  web 338, server 147), +1 к фазе 7 за счёт нового случая в `create-instance`.
- `rg "crypto\." packages/web/src/application` — пусто; в `infrastructure` остался только фикстур
  `crypto.randomUUID()` в тесте persist-репозитория.
- Живьём (dev-стек `web:dev` + `server:dev`, headless Chromium по CDP, настоящие события мыши,
  DnD из меню синтетическими `DragEvent` с общим `DataTransfer`):
  - нода `blur` из левого меню — id uuid, попала в сохранённый тост;
  - группа по `colorNoise` (связан in→out): id группы, инстанса, group input/output — uuid, инстанс
    подключён `in>instance`, `instance>hm`, внутри `groupInput, colorNoise, groupOutput`;
  - разгруппировка: инстанс исчез, нода вернулась под новым uuid (копия, как и задумано);
  - Alt+drag: 6 → 7 нод, копия осталась на прежнем месте с новым uuid, оригинал уехал за указателем;
  - перезагрузка страницы поднимает сохранённый тост с uuid-группой — `fromSaved` новые id принимает.

## Подводные камни

- Сохранённый редактор в `localStorage` — `{ graph, positions, groupPositions }`, а не граф:
  проверка «в живую» по `localStorage` должна читать `graph.nodes` и `positions[id]` отдельно.
- Запись persist дебаунсится 300 мс (`workspace.layout`), а монтаж страницы сохраняет дефолтный тост
  сам — читать состояние раньше ~1 с после действия нельзя.
- Меню нод — нативный HTML5 DnD (`draggable` + `dataTransfer`, MIME `application/x-xtc-node-type`);
  в headless он воспроизводится синтетическими `dragstart`/`dragover`/`drop` с одним `DataTransfer`,
  `dispatchDragEvent` не нужен.
- GitHub в partial outage в момент пуша: workflow `Release` на `67ff97b` не создался вовсе (не
  failure — ноль запусков). Локальные проверки зелёные, CI надо перепроверить, когда Actions оживёт.

## Остаток

- **Фаза 9** — распил `animation-node.component.svelte` на три роли (транспорт и окно таймлайна,
  ключи и дорожки, рамка ноды и строки параметров).
- **Таблица фаз в плане** всё ещё говорит «фаза 8 не начато» — правка в `iwwwanow_architecture` идёт
  PR, не делалась.
- **Ручной прогон UI** после фаз 5 и 8–9 человеком: проверки выше — headless, граф без связи
  input→output в браузере так и не открывался.
- `upload.too_large` по-прежнему показывает `megapixels` как MB — не правил.
