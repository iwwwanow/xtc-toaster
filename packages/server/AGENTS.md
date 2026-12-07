# packages/server — architecture rules

Правила — плейбук [`iwwwanow/architecture`](https://github.com/iwwwanow/architecture) v1.5.0,
профиль `service`. Линтер — `@iwwwanow/eslint-config/service` (границы слоёв, имена, пакеты).

## Отступления

- `arch-bnd-03` — `application` импортирует `@xtc-toaster/lib`: рендер и кодирование png
  (`shared/run-graph.util.ts`, `use-cases/render.use-case.ts`), потому что рендер ещё не разделён
  на `domain` и порты. Сборка gif/mp4 ушла за порт `animation-assembly.port.ts` в фазе 6.
  Запись 2026-12-07.
- `arch-bnd-05`, `arch-bnd-08` — `composition/` нет, вход — `src/index.ts`, а не
  `entrypoints/main.ts`; репозитории, адаптеры и юс-кейсы собираются в entrypoint. Снять после
  рефакторинга под профиль `service`. Запись 2026-12-07.
- `arch-rel-01` — конфиг читается инлайн в `src/index.ts`, без схемы и `config.ts`. Снять при
  рефакторинге конфига. Запись 2026-12-07.
- `arch-rel-02`, `arch-rel-03`, `arch-rel-08` — нет логгера с redaction, нет обработчиков
  `unhandledRejection`/`uncaughtException`, `/healthz` — константа. Снять при рефакторинге
  надёжности. Запись 2026-12-07.