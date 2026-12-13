# lib — слои, решения, единицы

Решения по `packages/lib` (профиль `lib`): границы слоёв, единицы и поведение операций — то, что нельзя
прочитать из кода без потери «почему». Текущую раскладку файлов спека не пересказывает: её источник —
сам код и `AGENTS.md`. История решений — `journal/diary/2026-08-31_render-stack-architecture-decision.md`,
`journal/diary/2026-08-29_domain-spec-review.md`; старый план на libvips отменён
(`journal/backlog/2026-08-30_sharp-libvips-integration.md`).

## Границы

- **Домен — zero-DOM.** `domain/` работает только на `Uint8ClampedArray` RGBA (`ImageRawDataArray`) и не
  импортирует `canvas`, файлы или процессы. Браузер и диск трогает только `infrastructure/`.
- **Публичная поверхность — `domain/entities` + `domain/types`.** `domain/services` и `domain/utils` —
  внутренние: их вызывают только `Layer` / `Composition`. Поэтому у пакета нет корневого энтри, есть
  `./domain` и `./infrastructure` — потребитель называет слой, а `application` не достаёт canvas / ffmpeg.
- **web не импортирует lib.** Пиксели считает сервер; библиотека живёт в bun-процессе, не в браузере.
- **`Layer`/`Composition` не знают про граф.** Граф планирует сервер (`planGraph`), lib получает вызовы
  операций; сервер конвертирует единицы контракта в lib'овские (percent / mm → px, hex → `Color`).

## Поведение операций

- **Плоский API.** Один метод на тип ноды графа, одно имя во всех слоях (contract → server → lib, 01.11):
  select — `selectColor` / `selectVivid` / `selectBright` / `channel`; color — `fill` / `tint` /
  `colorNoise` / `opacity`; effect — `blur`; move — `move` / `rotate` / `scale` / `skew` / `turn3d` /
  `corners` / `matrix`; плюс `setBlendMode`.
- **Операции жадные и заменяют буфер.** Метод пиксельной операции сразу переписывает `imageData` в порядке
  вызова и может вернуть новый буфер — поэтому `RenderOps` сервера берёт `layer.imageData` после вызова, а
  не переданный аргумент. Исключение: `opacity` и `setBlendMode` только копятся в опциях слоя и
  применяются в `Composition.render()`.
- **`channel` — не маска.** RGB заменяется цветом-индикатором канала, значение канала уходит в alpha. У
  масок наоборот: RGB как есть, alpha — вес совпадения. Это сознательно разные операции, не объединяются.
- **`Composition.render()`** сводит слои в порядке создания через composer'ы `normal` (alpha), `add`,
  `lch-hue`.
- **`colorNoise` не знает, откуда случайность.** `colorNoise(data, options, random)` и
  `Layer.colorNoise(options, random)` принимают обязательный `random: () => number` — без дефолта:
  параметр с дефолтом из платформы не инъекция, и тест должен выбирать источник сам. `Math.random` в
  домене нет; платформенный генератор передаёт инфраструктура (серверный адаптер), тесты — фиксированный
  seeded-генератор, поэтому визуальный контакт-лист воспроизводим. Если появится сид/кэш — вернуться к
  порту `Random` в application.

## Единицы и цвет

- Цвета внутри нормализованы в `0–1`, в хранилище (`ImageRawDataArray`) — `0–255`.
- HSL — все компоненты `0–1`.
- HSV — H в градусах (`0–360`), S и V в процентах (`0–100`) — унаследовано от legacy, оставлено для
  паритета: `selectVivid` берёт saturation процентом, `selectBright` — value процентом.
- `selectColor` берёт hue в градусах, tolerance нормализован к колесу (`0–1`, половина ширины полосы);
  серая точка не проходит ни один цветовой отбор.
- Геометрия — в px кадра; `rotate` / `turn3d` — градусы, `scale` / `skew` — множители (`skew` — тангенс
  угла наклона). Матрица `matrix` — 3×3 row-major гомография, `[x, y, 1] · H`, перенос — последняя строка.
- `opacity` — `0–1`; blend mode — одна из строк `layers` (`normal`, `add`, `lch-hue`).

## Файлы и кодек

- `infrastructure/image-codec.ts` — байты: `decodePixels`, `encodePng`, `decodeImage`, `isPngOrJpeg`.
  Единственный энкодер и декодер lib.
- `infrastructure/image-file.ts` — обёртки над файлами: `rawDataToImageFile` пишет `encodePng`;
  `imageFileToRawData` при `scale = 1` отдаёт байты в `decodePixels`, при другом масштабе идёт прежним
  canvas-путём (масштабирование меняет качество — отдельный риск, поэтому не слито).
- Ограничения `canvas`: не декодирует webp и игнорирует EXIF orientation — вызывающий код это учитывает.
- `assembleGif` / `assembleVideo` / `loopVideoTo` — ffmpeg-subprocess с узким typed-контрактом по флагам;
  в браузере недоступны, поэтому живут в `infrastructure`.

## План: нативный бэкенд (не текущее состояние)

Здесь записан план переезда расчёта пикселей на Zig + Skia (решение 2026-08-31/2026-09-06). В репозитории
этого ещё нет: ни `lib-native`, ни `infrastructure/ffi/*`, ни `application/toast.ts` не существуют —
актуальная реализация целиком на TS + `canvas`.

- **Skia** — тупой калькулятор пикселей без состояния: blur, alpha/add blend, аффинные и гомографические
  трансформации, декод/энкод (`SkCodec` / `SkPngEncoder`) вместо node-canvas.
- **Zig (`lib-native`)** — состояние и оркестрация (`Composition`, `Layer`) плюс математика без готового
  Skia-эквивалента: HSV-маски с falloff, `colorNoise`, `lch-hue` compose, сборка матриц и гомографии,
  color-space конвертации, `Matrix` без per-pixel аллокаций.
- **Bun/TS** — держит хэндлы на Zig-объекты через `bun:ffi`, занимается файлами и ffmpeg, отдаёт
  публичный API. Узкая FFI-таблица (create/destroy, операции слоя, `render`) — контракт с тестом на
  рассинхрон сигнатур.
- Bun ↔ Skia не говорит напрямую: Skia линкуется в Zig на этапе сборки, границу через `dlopen` видит только
  Bun ↔ Zig.

Детали и статус — `journal/backlog/2026-10-06_native-backend-zig-skia-migration.md`.
