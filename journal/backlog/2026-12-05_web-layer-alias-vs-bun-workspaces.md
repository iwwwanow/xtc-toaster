# Слои web — tsconfig paths, а не bun workspaces

Алиасы слоёв `web/application` / `web/infrastructure` / `web/presentation` остаются через
`packages/web/tsconfig.json` → `paths`, bun workspaces для `src/*` не заводим. Алиас обслуживает два
импорта в `entrypoints/`, направление зависимостей уже проверяет `boundaries`, а workspaces добавят
lockfile, симлинки, HMR/`optimizeDeps` и Docker-возню, не убрав резолвер TypeScript для относительных
`*.ts` / `*.svelte`. Вернуться к workspaces стоит, если слои станут отдельными пакетами или их начнёт
импортировать кто-то вне SPA (server, storybook); текущая архитектура слоёв —
`journal/backlog/2026-11-30_web-architecture.md`.
