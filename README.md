# Pixi + Skia PDF TypeScript Demo

Тестовое приложение показывает один `PIXI.Container` двумя способами:

- слева через стандартный Pixi renderer;
- справа через собственную TypeScript-обертку `PixiSkiaRenderer`, которая обходит Pixi-дерево и рисует его в Skia CanvasKit.

## Запуск

```bash
npm install
npm run dev
```

Проверка production-сборки:

```bash
npm run build
```

## Что поддержано

- `PIXI.Container` с вложенными детьми;
- локальные transform-матрицы Pixi: translate, rotate, scale;
- `PIXI.Graphics`:
  - `drawRect` / `rect`;
  - `moveTo`;
  - `lineTo`;
  - fill и stroke;
- `PIXI.Sprite` с PNG-изображением.

## PDF backend

`src/skia/SkiaPdfBackend.ts` описывает отдельный контракт для Skia PDF backend и runtime-адаптер `CanvasKitPdfBackend`.

Обычная npm-сборка `canvaskit-wasm` рендерит через Skia в canvas, но не экспортирует публичные JS bindings для SkPDF. Поэтому кнопка PDF в стандартной сборке покажет диагностическое сообщение. Если подключить CanvasKit WASM со SkPDF bindings и предоставить один из методов `MakePDFDocument`, `MakeSkPDFDocument` или `SkPDF.MakeDocument`, тот же `exportPixiContainerToPdf` отрисует Pixi-контейнер на PDF canvas и вернет `Blob`.
