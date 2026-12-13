# `GraphError` не переезжает в `lib`

`GraphError` несёт `ErrorKey`, `params` и `NodeId` — это словарь ws-границы (`packages/contract/src/error.ts`), а `lib` — пиксельная модель с `Composition`/`Layer` и без зависимости от `contract`. Переезд в `lib` перевернул бы зависимость (`lib → contract`) и протащил бы клиентские ключи текста в библиотеку, которой пользуется CLI `toast-1_degas` и которая графа не видит. Класс остаётся в `domain/` сервера: файл без скоупа легален только там (`arch-nam-01`), и ошибка адресует узел графа, а не картинку.

В `lib` уместно другое — безключевая типизированная ошибка (`PixelOpError` вместо нынешних plain `Error` из `corners`/`turn3d`): сервер сам превращает её в `error.render_failed` с `nodeId`, а `lib` получает тестируемую причину, не зная про ws-ключи.

Подробности направления — `journal/backlog/2026-12-12_server-domain-graph-error.md`; фазы и порт — `journal/plans/2026-12-12_server-composition-render-port.md`.
