import { Application } from "pixi.js";
import "./styles.css";
import { createPixiScene, STAGE_HEIGHT, STAGE_WIDTH } from "./scene";
import { loadCanvasKit } from "./skia/loadCanvasKit";
import { PixiSkiaRenderer } from "./skia/PixiSkiaRenderer";
import {
  CanvasKitPdfBackend,
  exportPixiContainerToPdf,
} from "./skia/SkiaPdfBackend";

const appNode = queryRequired<HTMLDivElement>("#app");

appNode.innerHTML = `
  <section class="app">
    <div class="toolbar">
      <div>
        <h1>Pixi.js + Skia CanvasKit</h1>
        <p>
          Слева обычный Pixi renderer, справа тот же PIXI.Container,
          отрисованный собственной TypeScript-оберткой поверх Skia CanvasKit.
        </p>
      </div>
      <button id="export-pdf" type="button">Экспорт PDF</button>
    </div>

    <div class="stage-grid">
      <section class="panel">
        <h2>Pixi preview</h2>
        <div id="pixi-host" class="pixi-host"></div>
      </section>
      <section class="panel">
        <h2>Skia preview</h2>
        <canvas id="skia-canvas" width="${STAGE_WIDTH}" height="${STAGE_HEIGHT}"></canvas>
      </section>
    </div>

    <div id="status" class="status">Загрузка CanvasKit...</div>
  </section>
`;

const pixiHost = queryRequired<HTMLDivElement>("#pixi-host");
const skiaCanvas = queryRequired<HTMLCanvasElement>("#skia-canvas");
const exportButton = queryRequired<HTMLButtonElement>("#export-pdf");
const statusNode = queryRequired<HTMLDivElement>("#status");

exportButton.disabled = true;

bootstrap().catch((error: unknown) => {
  statusNode.textContent =
    error instanceof Error ? error.message : "Не удалось запустить приложение.";
});

async function bootstrap(): Promise<void> {
  const scene = await createPixiScene();

  const pixiApp = new Application();
  await pixiApp.init({
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
    backgroundColor: 0xffffff,
    antialias: true,
  });
  pixiApp.stage.addChild(scene);
  pixiHost.appendChild(pixiApp.canvas);

  const canvasKit = await loadCanvasKit();
  const surface = canvasKit.MakeSWCanvasSurface(skiaCanvas);

  if (!surface) {
    throw new Error("Cannot create Skia surface");
  }

  const pixiSkiaRenderer = new PixiSkiaRenderer(canvasKit);

  pixiApp.render();
  pixiSkiaRenderer.render(scene, {
    canvas: surface.getCanvas(),
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
  });
  surface.flush();

  statusNode.textContent = "Готово: Pixi-контейнер отрендерен через Skia.";
  exportButton.disabled = false;

  exportButton.addEventListener("click", () => {
    exportButton.disabled = true;

    try {
      const pdfBlob = exportPixiContainerToPdf(
        scene,
        pixiSkiaRenderer,
        new CanvasKitPdfBackend(canvasKit),
        {
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          title: "Pixi Skia export",
        },
      );

      downloadBlob(pdfBlob, "pixi-skia-export.pdf");
      statusNode.textContent = "PDF экспортирован.";
    } catch (error) {
      statusNode.textContent =
        error instanceof Error ? error.message : "Не удалось экспортировать PDF.";
    } finally {
      exportButton.disabled = false;
    }
  });
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function queryRequired<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Required element was not found: ${selector}`);
  }

  return element;
}
