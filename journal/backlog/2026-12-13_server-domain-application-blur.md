---
status: open
topics: [server, domain, application, architecture]
---
# 2026-12-13 — Размытая граница domain / application в сервере

При чтении `packages/server` 13.12 в коде остались TODO-вопросы о том, где проходит граница слоёв. `RenderUseCase` тонкий: валидация, `expandGroups`, загрузка картинки через порт. Обход графа, memoization, fan-out копий, порядок строк и накопленная прозрачность живут в `domain/render-engine.ts` (`renderPixels`), а проверки графа и план `RenderPlan` — в `domain/render-plan.ts` (`planGraph`). Вопрос: это оркестрация, которой место в `application`, или доменная логика, и тогда `domain` не перегружен ли.

`domain/image.ts` держит типы `Pixels` (`Uint8ClampedArray` RGBA) и `ImageSize`, которые тянет кодек. Они похожи на контрактные типы и могут переехать в `@xtc-toaster/contract`. Альтернатива — расписать domain сервера полноценно, без общих типов.

Сборка по модулям тоже требует пояснения: `composition/render.module.ts` и `composition/cleanup.module.ts` существуют отдельно на каждый воркер. Причина в коде: cleanup-воркер не должен статически тянуть `@xtc-toaster/lib/infrastructure` (второй воркер с canvas роняет bun, NAPI fatal error), а рендер получает `RenderUseCaseDeps`. Стоит проверить, нужна ли такая раскладка или её можно выразить проще.

Связанные записи: `journal/backlog/2026-12-12_server-domain-graph-error.md` (вынос `GraphError` в domain) и `journal/backlog/2026-12-12_architecture-audit.md`.

Решение отложено: владелец изучит границу внимательнее при более близком рассмотрении в следующих итерациях релиза.
