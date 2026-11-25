import { centerTransform, pointBounds } from '../core/geometry';
import type { Box } from '../core/geometry';
import type { DrawObject, TextObject } from '../core/types';

let context: CanvasRenderingContext2D | null | undefined;

export function textSize(object: TextObject) {
  context ??= document.createElement('canvas').getContext('2d');
  const lines = object.text.split('\n');
  const fallback = (line: string) => line.length * object.fontSize;
  const measure = context;
  const family = object.fontFamily === 'system-ui' ? object.fontFamily : `"${object.fontFamily.replace(/["\\]/g, '')}"`;
  if (measure) measure.font = `${object.fontWeight} ${object.fontSize}px ${family}`;
  const width = Math.max(1, ...lines.map((line) => measure?.measureText(line).width ?? fallback(line)));
  return { width, height: Math.max(1, lines.length * object.fontSize * object.lineHeight) };
}

function localBounds(object: DrawObject): Box {
  if (object.type === 'ellipse') return { x: -object.rx, y: -object.ry, width: object.rx * 2, height: object.ry * 2 };
  if (object.type === 'rect') return { x: 0, y: 0, width: object.w, height: object.h };
  if (object.type === 'text') return { x: 0, y: 0, ...textSize(object) };
  return pointBounds(object.points);
}

export function nodePlacement(object: DrawObject, box = localBounds(object)) {
  const pivot = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  return { ...object.transform, ...centerTransform(object.transform, pivot), offsetX: pivot.x, offsetY: pivot.y };
}

export function drawingBounds(object: DrawObject): Box {
  const box = localBounds(object);
  const center = nodePlacement(object, box);
  const angle = center.rotation * Math.PI / 180;
  const xExtent = Math.abs(Math.cos(angle) * box.width * center.scaleX / 2);
  const yExtent = Math.abs(Math.sin(angle) * box.height * center.scaleY / 2);
  const xCross = Math.abs(Math.sin(angle) * box.width * center.scaleX / 2);
  const yCross = Math.abs(Math.cos(angle) * box.height * center.scaleY / 2);
  const halfWidth = object.type === 'ellipse' ? Math.hypot(xExtent, yExtent) : xExtent + yExtent;
  const halfHeight = object.type === 'ellipse' ? Math.hypot(xCross, yCross) : xCross + yCross;
  return { x: center.x - halfWidth, y: center.y - halfHeight, width: halfWidth * 2, height: halfHeight * 2 };
}
