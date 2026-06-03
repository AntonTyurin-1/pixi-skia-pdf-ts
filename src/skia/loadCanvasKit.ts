import CanvasKitInit from "canvaskit-wasm";
import wasmUrl from "canvaskit-wasm/bin/canvaskit.wasm?url";
import type { CanvasKit } from "canvaskit-wasm";

let canvasKitPromise: Promise<CanvasKit> | null = null;

export function loadCanvasKit(): Promise<CanvasKit> {
  canvasKitPromise ??= CanvasKitInit({
    locateFile: (file) => (file.endsWith(".wasm") ? wasmUrl : file),
  });

  return canvasKitPromise;
}
