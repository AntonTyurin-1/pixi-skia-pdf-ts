import {
  Container,
  Graphics,
  Sprite,
  type Matrix as PixiMatrix,
} from "pixi.js";
import type {
  Canvas,
  CanvasKit,
  Image,
  Paint,
  Path,
} from "canvaskit-wasm";

type PathInstruction = {
  action: string;
  data: unknown[];
};

type GraphicsInstruction =
  | {
      action: "fill" | "cut";
      data: {
        style: {
          color: number;
          alpha: number;
        };
        path: {
          instructions: PathInstruction[];
        };
      };
    }
  | {
      action: "stroke";
      data: {
        style: {
          color: number;
          alpha: number;
          width: number;
          cap?: "butt" | "round" | "square";
          join?: "miter" | "round" | "bevel";
          miterLimit?: number;
        };
        path: {
          instructions: PathInstruction[];
        };
      };
    };

export interface RenderTarget {
  canvas: Canvas;
  width: number;
  height: number;
}

export class PixiSkiaRenderer {
  private readonly imageCache = new WeakMap<object, Image>();
  private readonly images = new Set<Image>();

  constructor(private readonly canvasKit: CanvasKit) {}

  render(container: Container, target: RenderTarget): void {
    const { canvas, width, height } = target;

    canvas.clear(this.canvasKit.WHITE);
    this.renderContainer(container, canvas);

    const borderPaint = new this.canvasKit.Paint();
    borderPaint.setColor(this.canvasKit.Color(0.9, 0.93, 0.97, 1));
    borderPaint.setStyle(this.canvasKit.PaintStyle.Stroke);
    borderPaint.setStrokeWidth(1);
    canvas.drawRect([0.5, 0.5, width - 0.5, height - 0.5], borderPaint);
    borderPaint.delete();
  }

  dispose(): void {
    for (const image of this.images) {
      image.delete();
    }

    this.images.clear();
  }

  private renderContainer(container: Container, canvas: Canvas): void {
    if (!this.isRenderable(container)) {
      return;
    }

    canvas.save();
    canvas.concat(this.toSkiaMatrix(container.localTransform));

    if (container instanceof Graphics) {
      this.renderGraphics(container, canvas);
    } else if (container instanceof Sprite) {
      this.renderSprite(container, canvas);
    }

    for (const child of container.children) {
      this.renderContainer(child, canvas);
    }

    canvas.restore();
  }

  private renderGraphics(graphics: Graphics, canvas: Canvas): void {
    const instructions = graphics.context.instructions as GraphicsInstruction[];

    for (const instruction of instructions) {
      if (instruction.action === "fill") {
        this.drawPathInstruction(
          instruction.data.path.instructions,
          canvas,
          this.createFillPaint(instruction.data.style),
        );
      }

      if (instruction.action === "stroke") {
        this.drawPathInstruction(
          instruction.data.path.instructions,
          canvas,
          this.createStrokePaint(instruction.data.style),
        );
      }
    }
  }

  private renderSprite(sprite: Sprite, canvas: Canvas): void {
    const resource = sprite.texture.source.resource as CanvasImageSource | undefined;

    if (!resource) {
      return;
    }

    const image = this.getSkiaImage(resource);
    const paint = new this.canvasKit.Paint();
    const width = sprite.texture.width;
    const height = sprite.texture.height;
    const left = -sprite.anchor.x * width;
    const top = -sprite.anchor.y * height;

    paint.setAlphaf(sprite.alpha);
    canvas.drawImageRect(
      image,
      [
        sprite.texture.frame.x,
        sprite.texture.frame.y,
        sprite.texture.frame.x + sprite.texture.frame.width,
        sprite.texture.frame.y + sprite.texture.frame.height,
      ],
      [left, top, left + width, top + height],
      paint,
      true,
    );
    paint.delete();
  }

  private drawPathInstruction(
    instructions: PathInstruction[],
    canvas: Canvas,
    paint: Paint,
  ): void {
    const path = this.buildPath(instructions);

    canvas.drawPath(path, paint);
    path.delete();
    paint.delete();
  }

  private buildPath(instructions: PathInstruction[]): Path {
    const builder = new this.canvasKit.PathBuilder();

    for (const { action, data } of instructions) {
      switch (action) {
        case "moveTo":
          builder.moveTo(numberAt(data, 0), numberAt(data, 1));
          break;
        case "lineTo":
          builder.lineTo(numberAt(data, 0), numberAt(data, 1));
          break;
        case "quadraticCurveTo":
          builder.quadTo(
            numberAt(data, 0),
            numberAt(data, 1),
            numberAt(data, 2),
            numberAt(data, 3),
          );
          break;
        case "bezierCurveTo":
          builder.cubicTo(
            numberAt(data, 0),
            numberAt(data, 1),
            numberAt(data, 2),
            numberAt(data, 3),
            numberAt(data, 4),
            numberAt(data, 5),
          );
          break;
        case "arc":
          builder.arc(
            numberAt(data, 0),
            numberAt(data, 1),
            numberAt(data, 2),
            numberAt(data, 3),
            numberAt(data, 4),
            Boolean(data[5]),
          );
          break;
        case "arcTo":
          builder.arcToTangent(
            numberAt(data, 0),
            numberAt(data, 1),
            numberAt(data, 2),
            numberAt(data, 3),
            numberAt(data, 4),
          );
          break;
        case "rect":
          builder.addRect([
            numberAt(data, 0),
            numberAt(data, 1),
            numberAt(data, 0) + numberAt(data, 2),
            numberAt(data, 1) + numberAt(data, 3),
          ]);
          break;
        case "circle":
          builder.addCircle(numberAt(data, 0), numberAt(data, 1), numberAt(data, 2));
          break;
        case "ellipse":
          builder.addOval([
            numberAt(data, 0) - numberAt(data, 2),
            numberAt(data, 1) - numberAt(data, 3),
            numberAt(data, 0) + numberAt(data, 2),
            numberAt(data, 1) + numberAt(data, 3),
          ]);
          break;
        case "poly":
          builder.addPolygon(flattenPoints(data[0]), data[1] !== false);
          break;
        case "closePath":
          builder.close();
          break;
      }
    }

    return builder.detachAndDelete();
  }

  private createFillPaint(style: { color: number; alpha: number }): Paint {
    const paint = new this.canvasKit.Paint();

    paint.setAntiAlias(true);
    paint.setColor(toSkiaColor(this.canvasKit, style.color, style.alpha));
    paint.setStyle(this.canvasKit.PaintStyle.Fill);

    return paint;
  }

  private createStrokePaint(style: {
    color: number;
    alpha: number;
    width: number;
    cap?: "butt" | "round" | "square";
    join?: "miter" | "round" | "bevel";
    miterLimit?: number;
  }): Paint {
    const paint = new this.canvasKit.Paint();

    paint.setAntiAlias(true);
    paint.setColor(toSkiaColor(this.canvasKit, style.color, style.alpha));
    paint.setStyle(this.canvasKit.PaintStyle.Stroke);
    paint.setStrokeWidth(style.width);
    paint.setStrokeCap(this.strokeCap(style.cap));
    paint.setStrokeJoin(this.strokeJoin(style.join));
    paint.setStrokeMiter(style.miterLimit ?? 10);

    return paint;
  }

  private getSkiaImage(resource: CanvasImageSource): Image {
    const key = resource as object;
    const cached = this.imageCache.get(key);

    if (cached) {
      return cached;
    }

    const image = this.canvasKit.MakeImageFromCanvasImageSource(resource);

    this.imageCache.set(key, image);
    this.images.add(image);

    return image;
  }

  private toSkiaMatrix(matrix: PixiMatrix): number[] {
    return [matrix.a, matrix.c, matrix.tx, matrix.b, matrix.d, matrix.ty, 0, 0, 1];
  }

  private isRenderable(container: Container): boolean {
    return container.visible && container.alpha > 0 && (container as { renderable?: boolean }).renderable !== false;
  }

  private strokeCap(cap: "butt" | "round" | "square" | undefined) {
    if (cap === "round") return this.canvasKit.StrokeCap.Round;
    if (cap === "square") return this.canvasKit.StrokeCap.Square;
    return this.canvasKit.StrokeCap.Butt;
  }

  private strokeJoin(join: "miter" | "round" | "bevel" | undefined) {
    if (join === "round") return this.canvasKit.StrokeJoin.Round;
    if (join === "bevel") return this.canvasKit.StrokeJoin.Bevel;
    return this.canvasKit.StrokeJoin.Miter;
  }
}

function toSkiaColor(canvasKit: CanvasKit, color: number, alpha = 1) {
  return canvasKit.Color(
    ((color >> 16) & 0xff) / 255,
    ((color >> 8) & 0xff) / 255,
    (color & 0xff) / 255,
    alpha,
  );
}

function numberAt(data: unknown[], index: number): number {
  const value = data[index];

  if (typeof value !== "number") {
    throw new Error(`Unsupported Pixi path instruction value at index ${index}`);
  }

  return value;
}

function flattenPoints(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }

  if (value.every((point) => typeof point === "number")) {
    return value as number[];
  }

  return value.flatMap((point) => {
    if (
      typeof point === "object" &&
      point !== null &&
      "x" in point &&
      "y" in point &&
      typeof point.x === "number" &&
      typeof point.y === "number"
    ) {
      return [point.x, point.y];
    }

    return [];
  });
}
