# Ревизия web: порты, локализация, компоненты

Пункты ручного просмотра web, которые надо обсудить и превратить в решения: порты и репозитории
объявлены интерфейсами, `MenuItem` лежит в `application/entities`, реестр текстов — в
`application/shared`, TODO-комментарии в `application` и `presentation` не проверены, межслойные импорты
относительные при наличии tsconfig-алиасов, `editor.component.svelte` — 362 строки, константы таймаутов
живут в `state/deadline.util.ts`, `editor.context.ts` — в `state`, `config.ts` — в корне `src`, `main.ts` —
в `entrypoints`.

Открытые вопросы:

- порты и репозитории: интерфейс или абстрактный класс — что даёт при ручной сборке и тестовых фейках;
- `application/entities/menu-item.entity.ts`: `MenuNodeType` — модель создания узла, `MenuItem` и
  `groupItem` / `itemGroup` — payload левого меню, то есть presentation;
- `application/shared/message.util.ts`: реестр ключей в application, тексты — в
  `infrastructure/localization`; `arch-txt-02` говорит «виден через баррель портов», а в проекте — через
  общий баррель application;
- TODO: `track-param`, `add-linked-track`, `move-keys` — композиция юс-кейсов через `new` на уровне
  модуля; `add-track` (id), `wire.component` (юс-кейс?), `labels.hook` (домен?) — устаревшие;
  `render.store` (уведомление пользователю) — продуктовое, место в planning;
- относительные импорты против алиасов `web/application`, `web/infrastructure`, `web/entrypoints`;
- `editor.component.svelte` → `useEditor` в `hooks/*.hook.svelte.ts`, spread пропсов SvelteFlow; затем
  ревизия остальных presentation-компонентов (кандидаты — `animation-timeline.component.svelte` 210,
  `actions-panel.component.svelte` 189; `animation-node.component.svelte` — 61 строка);
- `state/` против `store/`, куда девать `*.util.ts` и константы таймаутов;
- `editor.context.ts` — `state` или `hooks`;
- `config.ts` и `main.ts` — оставить в корне `src` и `entrypoints` (профиль web) или менять правило.
