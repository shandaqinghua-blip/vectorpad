import type { DrawObject, ObjectStyle, TextFormat } from './types';

type Paint = 'fill' | 'stroke' | 'shape' | 'image';
export type Appearance = { paint: Paint; style: ObjectStyle; text?: TextFormat };

function paintOf(object: DrawObject): Paint {
  if (object.type === 'image') return 'image';
  if (object.type === 'text') return 'fill';
  if (object.type === 'line' || object.type === 'arrow' || object.type === 'freehand') return 'stroke';

  const openPath = object.type === 'path'
    && object.contours.every(({ closed }) => !closed)
    && !object.style.fill;
  return openPath ? 'stroke' : 'shape';
}

export function sampleAppearance(object: DrawObject): Appearance {
  const appearance: Appearance = { paint: paintOf(object), style: object.style };
  if (object.type === 'text') {
    const { fontSize, fontFamily, fontWeight, align, lineHeight } = object;
    appearance.text = { fontSize, fontFamily, fontWeight, align, lineHeight };
  }
  return appearance;
}

function paintChanges(target: Paint, sample: Appearance): Partial<ObjectStyle> {
  const { paint, style } = sample;
  const patch: Partial<ObjectStyle> = { opacity: style.opacity };
  // 位图没有可编辑的填充和描边，两端只要有位图，就只复制透明度。
  if (target === 'image' || paint === 'image') return patch;

  if (target === 'fill') {
    // 文字用填充显色；来源只有线条时，使用线条颜色。
    if (paint === 'stroke') patch.fill = style.stroke;
    else if (paint === 'shape') patch.fill = style.fill ?? style.stroke;
    else patch.fill = style.fill;
    return patch;
  }

  if (target === 'stroke') {
    if (paint === 'fill') patch.stroke = style.fill;
    else if (paint === 'shape') patch.stroke = style.stroke ?? style.fill;
    else patch.stroke = style.stroke;
  } else {
    // 形状可以同时拥有填充和描边，来源缺少的那部分保留目标原样。
    if (paint !== 'stroke') patch.fill = style.fill;
    if (paint !== 'fill') patch.stroke = style.stroke;
  }

  if (paint !== 'fill') {
    patch.strokeWidth = style.strokeWidth;
    patch.dash = style.dash;
  }
  return patch;
}

export function applyAppearance(object: DrawObject, sample: Appearance): DrawObject {
  const patch = paintChanges(paintOf(object), sample);
  const format = object.type === 'text' ? sample.text : undefined;
  const styleChanged = (Object.keys(patch) as (keyof ObjectStyle)[])
    .some((key) => patch[key] !== object.style[key]);
  const textChanged = format && object.type === 'text'
    && (Object.keys(format) as (keyof TextFormat)[]).some((key) => format[key] !== object[key]);

  // 返回同一个对象让命令层识别“没有变化”，避免重复粘贴堆积无效撤销记录。
  if (!styleChanged && !textChanged) return object;
  return { ...object, ...format, style: { ...object.style, ...patch } };
}
