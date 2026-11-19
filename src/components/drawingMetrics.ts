import { centerTransform, pointBounds } from '../core/geometry';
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

export function pivotFor(object: DrawObject) {
  if (object.type === 'ellipse') return { x: 0, y: 0 };
  if (object.type === 'rect') return { x: object.w / 2, y: object.h / 2 };
  if (object.type === 'text') {
    const { width, height } = textSize(object);
    return { x: width / 2, y: height / 2 };
  }
  const box = pointBounds(object.points);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export function nodePlacement(object: DrawObject) {
  const pivot = pivotFor(object);
  return { ...object.transform, ...centerTransform(object.transform, pivot), offsetX: pivot.x, offsetY: pivot.y };
}
