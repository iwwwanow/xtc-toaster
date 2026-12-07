# packages/server — architecture rules

Правила — плейбук [`iwwwanow/architecture`](https://github.com/iwwwanow/architecture) v1.3.1,
профиль `service`. Линтер — `@iwwwanow/eslint-config/service` (границы слоёв, имена, пакеты).

## Отступления

- `arch-bnd-03` — `application` импортирует `@xtc-toaster/lib`: рендер и кодирование png
  (`shared/run-graph.util.ts`, `use-cases/render.use-case.ts`) и сборку gif/mp4 через ffmpeg
  (`use-cases/render-animation.use-case.ts:13,77-78`), потому что рендер ещё не разделён на
  `domain` и порты. Снять в фазе 6 плана 07.12 — сборка уходит за порт
  `animation-assembly.port.ts`, рендер и кодирование остаются. Запись 2026-12-07.
- `arch-bnd-05`, `arch-bnd-08` — `composition/` нет, вход — `src/index.ts`, а не
  `entrypoints/main.ts`; сервер собирается в entrypoint. Снять после рефакторинга под профиль
  `service`. Запись 2026-12-07.
- `arch-uc-01` — `render` и `renderAnimation` — функции, а не классы с единственным `execute`.
  Снять при рефакторинге юс-кейсов. Запись 2026-12-07.
- `arch-rel-01` — конфиг читается инлайн в `src/index.ts`, без схемы и `config.ts`. Снять при
  рефакторинге конфига. Запись 2026-12-07.
- `arch-rel-02`, `arch-rel-03`, `arch-rel-08` — нет логгера с redaction, нет обработчиков
  `unhandledRejection`/`uncaughtException`, `/healthz` — константа. Снять при рефакторинге
  надёжности. Запись 2026-12-07.
