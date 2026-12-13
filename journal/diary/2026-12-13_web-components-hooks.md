# 2026-12-13 — Web: семёрка компонентов на хуки, отладочный вход, баннер рендера

Работа по плану `journal/plans/2026-12-12_web-components.md`. Ветка `refactor/web-components` создана от master `c152146` в отдельном worktree `/home/iwwwanow/Projects/iwwwanow_xtc-toaster-web-components`; основной чекаут остаётся на master, ветка не запушена. История: 7 коммитов (`78b21f7`, `155149e`, `184f857`, `78ec7df`, `c09560c`, `5b4e94c`, `f6d2533`).

### Сделано
* **Хуки:** парные `*.hook.svelte.ts` по `arch-nam-07` для `actions-panel`, `animation-channels`, `animation-transport`, `animation-key-settings`, `slider`, `selection-toolbar-panel`, `node-menu-panel`. Данные в хук — аксессорами (`() => data`), состояние — `$state`-поля класса, `bind:`/`$bindable` остаются в компонентах. Эталоны — `editor` и `animation-timeline`.
* **Баннер:** ошибка рендера видна в `actions-panel` над кнопкой download (`session.renderError`, текст `errorText`, класс `field__error_ai-generated`); output-нода по-прежнему показывает её и подсвечивается.
* **Отладочный вход:** `entrypoints/debug.entrypoint.ts` удалён, `isDebugMenu`/`applyDebug` живут в `composition/debug.module.ts` без сайд-эффектов при импорте (`arch-bnd-08`); `main.ts` и `app.entrypoint.svelte` импортируют из `composition`.
* **Тест конфига:** `packages/web/tests/config.test.ts` → `packages/web/src/config.test.ts` (`arch-nam-01`).
* Не тронуты: `layers-node`, `RENDER_MAX_LAYERS` (задача server-reliability), `editor`, `animation-timeline`, редизайн UI.

### Решения
* **Слайдер:** `$state`-значение плюс `$effect`, синхронизирующий его с `animated ?? value`, вместо записи в `$derived` — в классе такая запись ненадёжна. Pointer capture, порог и «клик → ввод» сохранены как были.
* **`slider.util`:** перенесён из `components/controls/` в `presentation/utils/`: `import-x/no-internal-modules` не пускал хук в баррель компонентов. `stepOf` теперь из `utils`, единственный потребитель — `group-node`.
* **`useSelectionToolbar`:** `useSvelteFlow` вызывается в конструкторе хука (компонент создаёт хук при инициализации, контекст есть); сброс `groupError` — в `$effect` хука.
* **`node-menu-panel`:** хук держит только DnD, подсказку и ссылку меню; пункты (`NODE_*`, `groupItem`) остаются в `node-menu.hook.ts`.
* **Channels:** `groups`/`collapsed`/`toggleGroup` приходят аксессорами, потому что это состояние делит таймлайн.

### Проверка
* **Гейты:** `bun run --filter @xtc-toaster/web typecheck`, `lint`, `test` (354 теста) и `vite build` зелёные.
* **Браузер:** headless Chromium через CDP, по фазам 40+38+20+20+7+8 проверок, все прошли: armed-clear с 3-секундным сбросом, undo/redo, импорт/экспорт тоста и отказ битого, loop-режимы и кламп, баннер ошибки и его снятие после успешного рендера, транспорт (frame/fps/окно/cycle/play/prev|next key/fit), группы и кривая, `+ key`/`×`, drag строк, строка ключа, drag/shift-drag/медленный drag слайдера, клик→ввод, Enter/Esc/мусор/кламп, порог 1 px, стрелки и `‹ ›`, locked/animated/driver, group/ungroup/open и текст отказа, drag из меню на пустое место и на связь, подсказки и их скрытие, alt-копия, удаление ПКМ с undo, `?menu`, `?toast`, `DEBUG_IMAGE`.
* **Ревью:** независимое ревью ветки отдельным агентом — замечаний нет.

### Подводные камни
* **Блокировка полей:** рендер после каждого изменения держит `session.locked` несколько сотен миллисекунд — синтетическая мышь, нажатая сразу после коммита, игнорируется. Сценарии ждут снятия `drag-field_locked`.
* **Headless-сценарии:** на уменьшенном масштабе узлы уезжают под левую панель меню — перед кликами нужен зум или пан. `Ctrl`/`Meta`+клик в этой сборке не мультивыделяет, для группы надёжнее клик по одному узлу.
* **Баррель в промежуточных коммитах:** чтобы разрезать фазу 2 по компонентам при общем `hooks/index.ts`, версии файла ставились в индекс через `git update-index --cacheinfo`.
* **SSH:** после перезапуска opencode-сервера agent пустеет, подписанные коммиты падают; лечится `ssh-add ~/.ssh/id_ed25519`.

### Остаток
Ветка готова к мержу владельцем; ручной прогон интерфейса владельцем (UI он рисует сам) не проводился. Дальше — мерж и релиз 1.0 по `journal/plans/2026-12-12_release-1.0-parallel-sequence.md`.
