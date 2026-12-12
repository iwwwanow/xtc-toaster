# packages/server — architecture rules

Профиль `service`; версия плейбука и пин линтера — корневой `AGENTS.md`. Линтер —
`@iwwwanow/eslint-config/service` (границы слоёв и суб-областей, имена и скоупы, пакеты).

## Отступления

- `arch-rel-02`, `arch-rel-03`, `arch-rel-08` — нет логгера с redaction, нет обработчиков
  `unhandledRejection`/`uncaughtException`, `/healthz` — константа. Снять при рефакторинге
  надёжности. Запись 2026-12-07.