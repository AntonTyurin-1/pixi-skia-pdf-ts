import { Container, Graphics, Sprite, Texture } from "pixi.js";

export const STAGE_WIDTH = 720;
export const STAGE_HEIGHT = 540;

export async function createPixiScene(): Promise<Container> {
  const stage = new Container();

  const background = new Graphics()
    .drawRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)
    .fill({ color: 0xffffff });
  stage.addChild(background);

  const rotatedRect = new Graphics()
    .drawRect(-70, -45, 140, 90)
    .fill({ color: 0x38bdf8, alpha: 0.85 })
    .stroke({ color: 0x0f172a, width: 4, join: "round" });
  rotatedRect.position.set(210, 170);
  rotatedRect.rotation = -0.32;
  rotatedRect.scale.set(1.2, 0.9);
  stage.addChild(rotatedRect);

  const polyline = new Graphics()
    .moveTo(0, 0)
    .lineTo(70, 36)
    .lineTo(140, -10)
    .lineTo(210, 58)
    .stroke({ color: 0xf97316, width: 8, cap: "round", join: "round" });
  polyline.position.set(85, 355);
  polyline.rotation = 0.12;
  stage.addChild(polyline);

  const nested = new Container();
  nested.position.set(455, 310);
  nested.rotation = 0.45;
  nested.scale.set(1.08);

  const nestedRect = new Graphics()
    .rect(-65, -65, 130, 130)
    .fill({ color: 0xa78bfa, alpha: 0.72 })
    .stroke({ color: 0x312e81, width: 5 });
  nested.addChild(nestedRect);

  const nestedLine = new Graphics()
    .moveTo(-90, 0)
    .lineTo(90, 0)
    .moveTo(0, -90)
    .lineTo(0, 90)
    .stroke({ color: 0x312e81, width: 3, cap: "round" });
  nested.addChild(nestedLine);
  stage.addChild(nested);

  const sprite = new Sprite(await createDemoTexture());
  sprite.anchor.set(0.5);
  sprite.position.set(520, 150);
  sprite.scale.set(1.35);
  sprite.rotation = 0.22;
  stage.addChild(sprite);

  return stage;
}

async function createDemoTexture(): Promise<Texture> {
  const canvas = document.createElement("canvas");
  const size = 96;
  const ctx = canvas.getContext("2d");

  canvas.width = size;
  canvas.height = size;

  if (!ctx) {
    throw new Error("Cannot create PNG demo texture");
  }

  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, "#22c55e");
  gradient.addColorStop(1, "#0369a1");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 24px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PNG", size / 2, size / 2);

  const image = new Image();
  image.src = canvas.toDataURL("image/png");
  await image.decode();

  return Texture.from(image);
}
