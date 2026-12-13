# 2026-12-07 — закрытие сессии: фаза 6 и актуализация плана

Фаза 6 плана `iwwwanow_architecture/journal/plans/2026-12-07_playbook-v1.4-and-service.md` закрыта:
хранилище сервера и его жизненный цикл ушли за юс-кейсы и контракты `application/repositories`,
суб-области `infrastructure` профиля `service` в линтере. Ветки влиты в `master` без PR и запушены;
релизы `@iwwwanow/eslint-config` `1.6.0` и приложения `v0.15.0`. Детали — решения, подводные камни,
ручной прогон — в `journal/diary/2026-12-07_server-storage-use-cases.md`.

План актуализирован и запушен: в таблице фаз 6 — готово, 7 — следующий шаг; в отклонениях записаны
`application/ports/clock.port.ts` (TTL и `bnd-03`), `framePath` в контракте `animations`, `find`
байтами вместо `Bun.file`, обновлённый `Enforced by` у `arch-bnd-01`; версии (`1.6.0` в плейбуке и
`packages/server`) и ветки (`feat/service-subareas`, `refactor/server-storage-use-cases`).

## Состояние

- Проверки `xtc-toaster`: `typecheck`, `lint`, `test` — 955 тестов (contract 278, lib 190, toasts 8,
  web 332, server 147); CI плейбука и приложения — success.
- Сервер проверен вручную: upload → рендер → gif с прогрессом → `/api/animations/<name>`; чужое имя —
  404, последовательность кадров после экспорта удалена.
- UI в браузере после фазы 5 так и не проверялся.

## Открытые мелочи

- `upload.too_large` несёт `megapixels: UPLOAD_MAX_MEGAPIXELS * 0.5`, а текст в web — «max ≈ {megapixels} MB»:
  лимит тела 10 MB показывает «1 MB». Приехало из старого кода, не правил.
- Ключа для таймаута рендера в реестре ошибок нет — фаза 7 его заведёт (`ERROR_PARAMS` +
  `en.localization.json`).

## Остаток

- **Фаза 7** — таймауты в web: upload 30 с, render 60 с, экспорт 120 с без кадра, снятие лока и явное
  состояние «сервер не ответил».
- **Фазы 8–9** — `id.port.ts` для пяти юс-кейсов web, распил `animation-node.component.svelte` на три роли.
- **Ручной прогон UI** после фаз 5, 7–9; QA — в конце релиза.