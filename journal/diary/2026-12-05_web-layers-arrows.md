# 2026-12-05 — веб-слои, стрелки клавиатуры через move-nodes

Последний код-пункт этапа 7 (`journal/backlog/2026-11-30_web-architecture.md`) закрыт: стрелки двигают
выделение через репозиторий, а не только в копии пропа xyflow. Начало — дневник
`journal/diary/2026-12-05_web-layers-stage-7-close.md`.

## Решения владельца

- шаг 5 px, Shift — 20 px (как у встроенных стрелок xyflow);
- двигать **всё выделение**, фокус на узле не нужен;
- серия нажатий — один шаг undo, как drag.

## Что сделано

- `presentation/hooks/arrow-move.hook.ts` — чистый `arrowDelta(key, shift)` → `{ x, y } | null`
  (`FlowPosition` из `application`), тест рядом: четыре направления, 1 / 4 px, не-стрелки;
- `presentation/layouts/workspace.layout.svelte` — `Arrow*` ловит тот же `onkeydown`, что Ctrl+Z:
  пропускает `input` / `textarea` / `select` / `contenteditable` и `[role="slider"]`, не берёт
  Ctrl / Alt / Meta и уже `defaultPrevented` события; новые позиции считает от `session.selectedNodes`
  и пишет `session.moveNodes` — тот же `MoveNodesUseCase`, что у `onnodedragstop`, нового юс-кейса нет;
- `editor.component.svelte` — `disableKeyboardA11y` у `SvelteFlow`, комментарий вместо `TODO(владелец)`;
- `packages/web/AGENTS.md` — строка о клавиатуре; план и `planning.md` — этап 7 закрыт.

## Подводные камни

- **Встроенный шаг xyflow — 5 px, Shift 20 px, а не 1/4.** В дневнике этапа 7 записано 1/4; на деле
  `moveSelectedNodes` (`store/index.js`) берёт `snapGrid` или базу 5 px и умножает на `event.shiftKey ? 4 : 1`.
  Первая версия повторяла 1/4, по решению владельца шаг сделали 5 / 20 — как встроенный.
- **`disableKeyboardA11y` выключает не только стрелки.** Уходят `Enter` / `Space` (выбрать), `Escape`
  (снять), фокус на `NodeSelection` и aria-описания узлов. Это сознательный размен: стрелки больше не
  требуют фокуса на узле, а второй источник истины пропадает. Проверка на `Slider` (фокус, `→`) в headless
  прошла — значение меняется, узел стоит.
- **Один шаг undo на серию** даёт существующая 300-мс пауза сохранения (`workspace.layout.svelte`):
  каждое нажатие пишет репозиторий и перезапускает таймер, после паузы — один `recordHistory`. Перед undo
  `step()` сам вызывает `recordHistory`, поэтому Ctrl+Z сразу после серии тоже откатывает её целиком.
- **`onkeydown` на `window`, а не на узле.** Так стрелки работают и без a11y-фокуса; поля и `Slider`
  отсекаются по `event.target`. Если появится ещё один контрол со стрелками — добавить его в исключения.

## Проверки

- `bun run --filter @xtc-toaster/web lint` — 0; `svelte-check` — 0 ошибок / 0 предупреждений;
- `bun run test` в корне: contract 276, lib 190, toasts 8, web 323 (+2 новых), server 132 — 0 падений;
  `bun run typecheck` и `bun run lint` в корне — зелёные;
- headless chromium (CDP, dev-стек: vite 5173 + сервер 3000, чистый профиль): клик по узлу, 3×`→` →
  +15 px и в репозитории (localStorage), и в DOM; один Ctrl+Z вернул всю серию; после
  повторного сдвига и перезагрузки позиция на месте; фокус в `Slider`, `→` — узел не двинулся.

## Осталось

- В этом репозитории код-пунктов этапа 7 нет. Вне репозитория — prettier для svelte в conform и
  `<leader>in` в dotfiles; ресерч `paramOf` vs `paramSources` не трогали.
- Коммит подписан, не запушен — публикует git-sync.
