export interface Picture {
  element: HTMLImageElement;
  source: Blob;
  zoom: number;
  x: number;
  y: number;
  angle: number;
}

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function decodePicture(file: Blob): Promise<Picture> {
  const url = URL.createObjectURL(file);
  const element = new Image();
  element.src = url;
  try {
    await element.decode();
    return { element, source: file, zoom: 1, x: 0, y: 0, angle: 0 };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("无法读取图片");
  }
}

export function releasePicture(picture: Picture | undefined) {
  if (picture) URL.revokeObjectURL(picture.element.src);
}

export function gridFrames(
  template: number[][],
  width: number,
  height: number,
  margin: number,
  gap: number,
) {
  const innerWidth = width - margin * 2;
  const innerHeight = height - margin * 2;
  const smallest = Math.min(
    ...template.map(
      ([, , w, h]) => Math.min(innerWidth * w, innerHeight * h) / 100,
    ),
  );
  const spacing = Math.min(gap, Math.max(0, Math.floor(smallest) - 2));
  const leading = Math.floor(spacing / 2);
  const trailing = spacing - leading;
  return template.map(([x, y, w, h]) => {
    const left =
      margin + Math.round((innerWidth * x) / 100) + (x > 0 ? leading : 0);
    const top =
      margin + Math.round((innerHeight * y) / 100) + (y > 0 ? leading : 0);
    const right =
      margin +
      Math.round((innerWidth * (x + w)) / 100) -
      (x + w < 99.998 ? trailing : 0);
    const bottom =
      margin +
      Math.round((innerHeight * (y + h)) / 100) -
      (y + h < 99.998 ? trailing : 0);
    return {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    };
  });
}

export function longFrames(
  pictures: Picture[],
  vertical: boolean,
  crossSize: number,
  margin: number,
  gap: number,
) {
  const inner = crossSize - 2 * margin;
  let offset = margin;
  const frames = pictures.map(({ element, angle }) => {
    const sizeAfterRotation = rotatedSize(
      element.naturalWidth,
      element.naturalHeight,
      angle,
    );
    const ratio = sizeAfterRotation.width / sizeAfterRotation.height;
    const size = Math.max(
      1,
      Math.round(inner * (vertical ? 1 / ratio : ratio)),
    );
    const frame = vertical
      ? { x: margin, y: offset, width: inner, height: size }
      : { x: offset, y: margin, width: size, height: inner };
    offset += size + gap;
    return frame;
  });
  const length = pictures.length ? offset - gap + margin : crossSize;
  return {
    frames,
    width: vertical ? crossSize : length,
    height: vertical ? length : crossSize,
  };
}

export function radians(angle: number) {
  return (angle * Math.PI) / 180;
}

export function rotatedSize(width: number, height: number, angle: number) {
  const cos = Math.abs(Math.cos(radians(angle)));
  const sin = Math.abs(Math.sin(radians(angle)));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

export function pictureBounds(
  picture: Picture,
  frame: Frame,
  crop = true,
): Frame {
  const { naturalWidth, naturalHeight } = picture.element;
  const required = rotatedSize(frame.width, frame.height, picture.angle);
  const rotated = rotatedSize(naturalWidth, naturalHeight, picture.angle);
  const scale = crop
    ? Math.max(required.width / naturalWidth, required.height / naturalHeight) *
      picture.zoom
    : Math.min(frame.width / rotated.width, frame.height / rotated.height);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  const offsetX = crop ? ((required.width - width) * picture.x) / 2 : 0;
  const offsetY = crop ? ((required.height - height) * picture.y) / 2 : 0;
  const cos = Math.cos(radians(picture.angle));
  const sin = Math.sin(radians(picture.angle));
  return {
    x: (frame.width - width) / 2 + offsetX * cos - offsetY * sin,
    y: (frame.height - height) / 2 + offsetX * sin + offsetY * cos,
    width,
    height,
  };
}

export async function renderImage(
  composition: {
    width: number;
    height: number;
    frames: Frame[];
    crop: boolean;
    angle: number;
  },
  pictures: (Picture | undefined)[],
  settings: {
    background: string;
    radius: number;
    format: string;
    quality: number;
  },
) {
  const { width, height, frames, angle } = composition;
  const output = rotatedSize(width, height, angle);
  const scale = Math.min(
    1,
    16384 / output.width,
    16384 / output.height,
    Math.sqrt(32_000_000 / (output.width * output.height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(output.width * scale));
  canvas.height = Math.max(1, Math.round(output.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("无法创建画布");

  context.scale(canvas.width / output.width, canvas.height / output.height);
  context.fillStyle = settings.background;
  context.fillRect(0, 0, output.width, output.height);
  context.translate(output.width / 2, output.height / 2);
  context.rotate(radians(angle));
  context.translate(-width / 2, -height / 2);
  frames.forEach((frame, index) => {
    const picture = pictures[index];
    if (!picture) return;
    const bounds = pictureBounds(picture, frame, composition.crop);
    context.save();
    context.beginPath();
    context.roundRect(
      frame.x,
      frame.y,
      frame.width,
      frame.height,
      settings.radius,
    );
    context.clip();
    context.translate(
      frame.x + bounds.x + bounds.width / 2,
      frame.y + bounds.y + bounds.height / 2,
    );
    context.rotate(radians(picture.angle));
    context.drawImage(
      picture.element,
      -bounds.width / 2,
      -bounds.height / 2,
      bounds.width,
      bounds.height,
    );
    context.restore();
  });

  const mime =
    settings.format === "jpg" ? "image/jpeg" : `image/${settings.format}`;
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.type === mime) resolve(blob);
        else reject(new Error("无法编码图片"));
      },
      mime,
      settings.quality / 100,
    );
  });
}
