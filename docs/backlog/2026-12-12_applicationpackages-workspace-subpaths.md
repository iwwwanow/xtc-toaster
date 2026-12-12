# `applicationPackages` не работает для workspace-пакетов

`eslint-plugin-boundaries` в профиле `service` видит источник зависимости по имени пакета до
резолва: `@xtc-toaster/lib/nonsense` приходит как `@xtc-toaster/lib` — но только если подпуть не
резолвится. Живой подпуть workspace-пакета резолвится в локальный файл (`packages/lib/...`), не
попадает ни в один `element`, а `checkAllOrigins: false` такие зависимости не проверяет — то есть
`@xtc-toaster/lib/domain` и `@xtc-toaster/contract/nonsense` проходят из `application` молча, и
`arch-bnd-03` в service остаётся правилом только на review. Поэтому в `xtc-toaster` запрет
`@xtc-toaster/lib/infrastructure` для `application` записан явным `no-restricted-imports`
(`packages/server/eslint.config.js`), причём с копией относительных групп из общего конфига — блок
перекрывает опции правила для этих файлов. Чинить стоит в `@iwwwanow/eslint-config`: либо учитывать
подпути в `applicationPackages` до резолва, либо завести отдельную опцию вида
`applicationSubpaths`; после этого локальный блок и копию групп убрать.
