# Привести xtc-toaster к плейбуку: остаток

`packages/web` уже соответствует профилю `web` (composition, баррели, линтер) и остаётся главным
эталоном плейбука. `test-toasts` уже перенесён из `application/use-cases/graph/` в `tests/` пакета,
`PLAIN` из `eslint.config.js` убран (в рабочем дереве, не закоммичено). Остаток — то, что правила
требуют, а проект пока не делает:

- **localization (`txt-01`)** — единый файл текстов с типизированными ключами и проверкой
  плейсхолдеров; сейчас подписи разбросаны по presentation. Станет web-эталоном правила.
- **`editor.store.svelte.ts`** — 1095 строк wiring; по `nam-05` делится по юс-кейсам и хукам
  (логика уже вынесена, осталась сборка). После распила файл становится эталоном `nam-05`.
- **env** — `version-panel` читает `import.meta.env` в presentation; по новому решению чтение
  переезжает в `src/config.ts`, вызывается из `entrypoints/main.ts` и передаётся в
  `composeApp(config)`.
- **`packages/server`** — сейчас функции вместо классов, `node:path` в `application`, нет `domain`
  и `composition/`; приводится к профилю `service` и после этого становится service-эталоном
  плейбука (сейчас его нет ни одного).

Источник решений — `iwwwanow_architecture/journal/backlog/2026-12-06_playbook-review-decisions.md`.
