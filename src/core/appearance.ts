import type { DrawObject, ObjectStyle, TextFormat } from './types';

type Paint = 'fill' | 'stroke' | 'shape' | 'image';
export type Appearance = { paint: Paint; style: ObjectStyle; text?: TextFormat };

function paintOf(object: DrawObject): Paint {
  if (object.type === 'image') return 'image';
  if (object.type === 'text') return 'fill';
  if (object.type === 'line' || object.type === 'arrow' || object.type === 'freehand') return 'stroke';
  if (object.type === 'path' && object.contours.every(({ closed }) => !closed) && !object.style.fill) return 'stroke';
  return 'shape';
}

export function sampleAppearance(object: DrawObject): Appearance {
  const { style } = object;
  const appearance: Appearance = { paint: paintOf(object), style };
  if (object.type === 'text') {
    const { fontSize, fontFamily, fontWeight, align, lineHeight } = object;
    appearance.text = { fontSize, fontFamily, fontWeight, align, lineHeight };
  }
  return appearance;
}

export function applyAppearance(object: DrawObject, sample: Appearance): DrawObject {
  const target = paintOf(object);
  const source = sample.style;
  const patch: Partial<ObjectStyle> = { opacity: source.opacity };
  // 文本、线条和位图的显色方式不同，跨类型粘贴时只迁移有意义的外观字段。
  if (target !== 'image' && sample.paint !== 'image') {
    if (target !== 'stroke' && (target === 'fill' || sample.paint !== 'stroke')) {
      patch.fill = target === 'fill' && sample.paint === 'shape' ? source.fill ?? source.stroke
        : sample.paint === 'stroke' ? source.stroke : source.fill;
    }
    if (target !== 'fill' && (target === 'stroke' || sample.paint !== 'fill')) {
      patch.stroke = target === 'stroke' && sample.paint === 'shape' ? source.stroke ?? source.fill
        : sample.paint === 'fill' ? source.fill : source.stroke;
      if (sample.paint !== 'fill') {
        patch.strokeWidth = source.strokeWidth;
        patch.dash = source.dash;
      }
    }
  }
  const format = object.type === 'text' ? sample.text : undefined;
  const changed = (Object.keys(patch) as (keyof ObjectStyle)[]).some((key) => patch[key] !== object.style[key]);
  const textChanged = format && object.type === 'text' && (Object.keys(format) as (keyof TextFormat)[]).some((key) => format[key] !== object[key]);
  return changed || textChanged ? { ...object, ...format, style: { ...object.style, ...patch } } : object;
}
