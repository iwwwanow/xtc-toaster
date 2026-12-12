# Источник случайности `colorNoise` — порт, а не `Math.random` в домене

`Math.random` в `packages/lib/domain/services/effects.ts` (`colorNoise`) — платформенный глобал в домене,
то есть ровно тот случай `arch-bnd-03`, что `Date` / `crypto`: источник случайности приходит параметром
(обязательным, без дефолта из платформы), реализация — адаптер в `infrastructure`, выбор — в `composition`.
`case "colorNoise"` в `packages/server/src/application/shared/run-graph.util.ts` при этом ни при чём: он
такой же конвертер контракта в lib, как остальные, — единственный без единиц измерения. Пока источник не
инъектирован, тесты мокают платформу (`effects.test.ts`), кадры анимации получают новый сид, а навесить на noise кэш нод нельзя без смены
поведения (`2026-10-08_server-render-cache.md`). Следствие уже отмечено в
`2026-10-03_lib-test-audit.md`; работает внутри отступления `arch-bnd-03` в `packages/server/AGENTS.md`
(application импортирует lib).
