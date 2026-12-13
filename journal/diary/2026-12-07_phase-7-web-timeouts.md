# 2026-12-07 — фаза 7: сроки в web (`arch-rel-05`)

Фаза 7 плана `iwwwanow_architecture/journal/plans/2026-12-07_playbook-v1.4-and-service.md`. Ветка
`fix/web-timeouts` (1 коммит), влита в `master` и запушена без PR. Открытый сокет — не ответ: upload,
рендер и экспорт получили срок, истечение даёт сообщение и снимает лок.

## Сделано

- `http-image-upload.adapter.ts` — `fetch` с `AbortSignal.timeout(30_000)`; срок параметр конструктора,
  тест берёт 10 мс. Обрыв — обычный отказ: `io.store` показывает `store.uploadFailed`.
- `presentation/state/deadline.util.ts` — `deadline(ms, onExpire)` с `arm` / `disarm` и константы
  `RENDER_TIMEOUT_MS` (60 с), `EXPORT_TIMEOUT_MS` (120 с).
- `render.store.svelte.ts` — срок ставится после `render()`, снимается ответом, закрытием сокета и
  `abandon()` (экспорт перехватывает сокет); истечение даёт `renderError` с ключом
  `error.render_timeout`, снимает `rendering` и останавливает play.
- `export.store.svelte.ts` — срок ставится на `renderAnimation` и продлевается каждым
  `animation-progress`, снимается `endExport`; файл gif/mp4 качается своим `AbortSignal.timeout`.
- `packages/contract/src/error.ts` — ключ `error.render_timeout`; текст в `en.localization.json`.

## Решения

- **Механика — отдельный помощник.** Стор с `$state` в `bun test` не компилируется (проверено),
  поэтому срок вынесен в `.util.ts`, а тест проверяет продление и снятие на нём; сам стор проверен
  вживую.
- **Экспорт снимает срок рендера.** Сервер выбрасывает висящий кадр из своей очереди latest-wins, и без
  `abandon()` через 60 с после старта экспорта всплывал бы ложный таймаут.
- **Сообщение не трогает `serverUnavailable`.** Сокет открыт, молчит ответ — «ушедший в реконнект»
  соврал бы.
- **Ключ назван по реестру** — `error.render_timeout` (в плане было `render/timeout`), иначе не
  ложится в `ERROR_PARAMS` рядом с `error.render_failed`.

## Проверка

- `bun run typecheck`, `bun run lint`, `bun run test` — 960 тестов (+5: срок, отказ upload).
- Вживую: dev-сервер + headless Chromium и заглушка сокета, которая не отвечает.
  - Рендер без ответа — «the server did not answer in time» в output через 60 с, `file-input`
    разблокирован, «server unavailable» нет (сокет жив).
  - Upload без ответа — «upload failed» через 30 с.
  - Экспорт — три `animation-progress` и тишина: сообщение через 126 с от старта, то есть 120 с после
    последнего кадра.

## Остаток

- **Фаза 8** — `id.port.ts` и `crypto-id.adapter.ts`, порт в пяти юс-кейсах.
- **Фаза 9** — распил `animation-node.component.svelte` на три роли.
- **Ручной прогон UI** после фаз 5 и 8–9: граф без связи input→output в браузере так и не открывался.
- `upload.too_large` по-прежнему показывает `megapixels` как MB — не правил.