import type { Canvas, CanvasKit } from "canvaskit-wasm";
import { PixiSkiaRenderer } from "./PixiSkiaRenderer";
import type { Container } from "pixi.js";

export interface PdfExportOptions {
  width: number;
  height: number;
  title?: string;
  author?: string;
}

export interface SkiaPdfDocument {
  beginPage(width: number, height: number): Canvas;
  endPage(): void;
  close(): Uint8Array | ArrayBuffer;
}

export interface SkiaPdfBackend {
  createDocument(options: PdfExportOptions): SkiaPdfDocument;
}

type CanvasKitWithPdf = CanvasKit & {
  MakePDFDocument?: (options?: Record<string, unknown>) => SkiaPdfDocument;
  MakeSkPDFDocument?: (options?: Record<string, unknown>) => SkiaPdfDocument;
  SkPDF?: {
    MakeDocument?: (options?: Record<string, unknown>) => SkiaPdfDocument;
  };
};

export class CanvasKitPdfBackend implements SkiaPdfBackend {
  constructor(private readonly canvasKit: CanvasKit) {}

  createDocument(options: PdfExportOptions): SkiaPdfDocument {
    const pdfCanvasKit = this.canvasKit as CanvasKitWithPdf;
    const metadata = {
      title: options.title ?? "Pixi Skia export",
      author: options.author ?? "pixi-skia-pdf-ts",
    };

    const factory =
      pdfCanvasKit.MakePDFDocument ??
      pdfCanvasKit.MakeSkPDFDocument ??
      pdfCanvasKit.SkPDF?.MakeDocument;

    if (!factory) {
      throw new Error(
        "PDF backend is not exposed by the installed canvaskit-wasm build. Use a CanvasKit build with SkPDF bindings and expose MakePDFDocument, MakeSkPDFDocument, or SkPDF.MakeDocument.",
      );
    }

    return factory(metadata);
  }
}

export function exportPixiContainerToPdf(
  container: Container,
  renderer: PixiSkiaRenderer,
  backend: SkiaPdfBackend,
  options: PdfExportOptions,
): Blob {
  const document = backend.createDocument(options);
  const canvas = document.beginPage(options.width, options.height);

  renderer.render(container, {
    canvas,
    width: options.width,
    height: options.height,
  });
  document.endPage();

  return new Blob([toArrayBuffer(document.close())], { type: "application/pdf" });
}

function toArrayBuffer(data: Uint8Array | ArrayBuffer): ArrayBuffer {
  if (data instanceof ArrayBuffer) {
    return data;
  }

  const copy = new Uint8Array(data.byteLength);
  copy.set(data);

  return copy.buffer;
}
