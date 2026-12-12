# packages/server — architecture rules

Профиль `service`; версия плейбука и пин линтера — корневой `AGENTS.md`. Линтер —
`@iwwwanow/eslint-config/service` (границы слоёв и суб-областей, имена и скоупы, пакеты).

## Отступления

- `arch-bnd-03` — `application` импортирует `@xtc-toaster/lib/domain` — рендер
  (`shared/run-graph.util.ts`), потому что рендер ещё не разделён на `domain` и порты. Кодирование
  png ушло из `application` в воркер (12.12), сборка gif/mp4 — за порт `animation-assembly.port.ts`
  (фаза 6). Снять, когда lib заберёт модель рендера. Запись 2026-12-07, уточнена 2026-12-12.
- `arch-bnd-05`, `arch-bnd-08` — `composition/` нет, вход — `src/index.ts`, а не
  `entrypoints/main.ts`; репозитории, адаптеры и юс-кейсы собираются в entrypoint. Снять после
  рефакторинга под профиль `service`. Запись 2026-12-07.
- `arch-rel-02`, `arch-rel-03`, `arch-rel-08` — нет логгера с redaction, нет обработчиков
  `unhandledRejection`/`uncaughtException`, `/healthz` — константа. Снять при рефакторинге
  надёжности. Запись 2026-12-07.