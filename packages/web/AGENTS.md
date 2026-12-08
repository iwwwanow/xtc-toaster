# packages/web — architecture rules

Правила — плейбук [`iwwwanow/architecture`](https://github.com/iwwwanow/architecture) v1.8.0,
профиль `web`. Отступлений нет; план и история решений — `docs/backlog/2026-11-30_web-architecture.md`.

## Направление вызовов

```
components → store | use case
store      → use case | repository | port
use case   → repository | port (application) → repository | adapter (infrastructure)
entrypoints → composition → infrastructure | application
```

- **Данные меняет только репозиторий.** Юс-кейс их не хранит и не мутирует: читает через порт,
  считает, просит записать. Запросы идут так же, как команды.
- **Файл тоста или картинка — репозиторий; показ и управление — store.** Store держит UI-состояние
  и derived; UI-состояние может быть входом юс-кейса, но не хранится в нём. Репозитории — `editor`
  (состояние тоста), `history` (undo / redo), `persist` (переживание перезагрузки); порты — `image-upload`,
  `render-socket`, `file-download`, `id`.
- **Выбор реализаций — только в `composition/`.** Сборка — `composeApp(config)`; `import.meta.env`
  читается один раз в `src/config.ts`, дальше конфиг идёт аргументом. Глобального `session` нет.
- **xyflow — односторонние пропсы.** Своего массива узлов у него нет: каждое изменение приходит
  событием и пишется юс-кейсом, нативные клавиши выключены. Пока жест идёт, позиции живут только
  в копии xyflow и в репозиторий не пишутся.
- **`application` импортирует только `@xtc-toaster/contract`** — ни xyflow, ни `@xtc-toaster/lib`, ни `node:*`.

## Юс-кейс или хук

**Юс-кейс** — правило тоста: нарушишь — изменится файл тоста или картинка.
**Хук** — правило показа и управления: пиксели, подписи, жесты, playhead.
Проверка: понадобится ли правило серверу или другому клиенту? Да — `application`, нет — `infrastructure/presentation`.

Юс-кейс: один класс — один публичный `execute`, зависимости в конструкторе (тест подменяет фейком),
тест рядом — `<name>.use-case.test.ts`.

## Имена и баррели

`kebab-case.scope.ext`. Скоупы: `.entity.ts`, `.use-case.ts`, `.component.svelte`, `.layout.svelte`,
`.store.svelte.ts`, `.context.ts`, `.repository.ts`, `.port.ts`, `.adapter.ts`, `.hook.ts` / `.hook.svelte.ts`,
`.mapper.ts`, `.module.ts`, `.util.ts`, `.localization.json`, `.localization.ts`, `.entrypoint.ts` /
`.entrypoint.svelte`.
Без скоупа — `index.ts`, `main.ts`, `config.ts` в корне `src/`.

Баррель на директорию, импорт снаружи — только через него; между слоями — через баррель слоя, внутри
`infrastructure` — через `index.ts` суб-области. Компонент — default-экспорт, в барреле перечислять явно:
`export { default as X } from "./x.component.svelte"`.

## Тексты

Пользовательские строки — только из `infrastructure/localization/` (`t(key, params)`, ключи и плейсхолдеры
всех локалей совпадают). Сообщения об ошибках сервера и общих правил — `{ key, params? }` из реестра
`@xtc-toaster/contract`; ui переводит их через `errorText` / `t`.

## Линтер

`bun run --filter @xtc-toaster/web lint` — community-плагины: имена и скоупы, направление слоёв,
пакеты слоя (`src/<layer>/package.json`, тесты свободнее). Источник правил — `eslint.config.js`.