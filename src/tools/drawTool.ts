import { makeId } from '../core/doc';
import { snapAngle } from '../core/geometry';
import { DEFAULT_TEXT } from '../core/types';
import type { DrawObject, ObjectStyle, TextObject, Vec2 } from '../core/types';

export type ShapeTool = 'rect' | 'ellipse' | 'line' | 'arrow' | 'freehand';
export type Tool = ShapeTool | 'select' | 'text' | 'hand' | 'connector';
export type Draft = { tool: ShapeTool; start: Vec2; end: Vec2; points: number[]; shift: boolean };

export const TOOLS = [
  ['select', '选择', 'V'], ['rect', '矩形', 'R'], ['ellipse', '椭圆', 'O'], ['line', '直线', 'L'],
  ['arrow', '箭头', 'A'], ['connector', '连线', 'C'], ['freehand', '画笔', 'P'], ['text', '文字', 'T'], ['hand', '抓手', 'H'],
] as const;

export function startDraft(tool: ShapeTool, point: Vec2): Draft {
  return { tool, start: point, end: point, points: [0, 0], shift: false };
}

export function extendDraft(draft: Draft, end: Vec2, shift: boolean): Draft {
  let points = draft.points;
  if (draft.tool === 'freehand' && points.length < 4000) {
    const x = end.x - draft.start.x, y = end.y - draft.start.y;
    // 使用画布单位节流，高倍缩放时也不会为同一小段路径采集大量点。
    if (Math.hypot(x - points.at(-2)!, y - points.at(-1)!) >= 2) points = [...points, x, y];
  }
  return { ...draft, end, points, shift };
}

function base(layerId: string, name: string, at: Vec2, style: ObjectStyle, id: string) {
  return { id, layerId, name, transform: { ...at, rotation: 0, scaleX: 1, scaleY: 1 }, style, visible: true, locked: false };
}

export function makeShape(draft: Draft, layerId: string, style: ObjectStyle, id = makeId()): DrawObject | null {
  const { tool, start, end, shift } = draft;
  if (tool === 'freehand') {
    if (draft.points.length < 4) return null;
    const stroke = { ...style, stroke: style.stroke ?? style.fill ?? '#2563EB', fill: null };
    return { ...base(layerId, '画笔', start, stroke, id), type: tool, points: draft.points, tension: 0 };
  }
  if (tool === 'line' || tool === 'arrow') {
    if (Math.hypot(end.x - start.x, end.y - start.y) < 2) return null;
    const target = shift ? snapAngle(start, end) : end;
    const points = [0, 0, target.x - start.x, target.y - start.y];
    const stroke = { ...style, stroke: style.stroke ?? style.fill ?? '#2563EB', fill: null };
    return tool === 'line'
      ? { ...base(layerId, '直线', start, stroke, id), type: tool, points }
      : { ...base(layerId, '箭头', start, stroke, id), type: tool, points, headSize: 12 };
  }

  const dx = end.x - start.x, dy = end.y - start.y;
  const width = shift ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.abs(dx);
  const height = shift ? width : Math.abs(dy);
  if (width < 2 || height < 2) return null;
  // 拖向左上时仍保存正宽高，避免拖拽方向改变图元的变换语义。
  const x = dx < 0 ? start.x - width : start.x, y = dy < 0 ? start.y - height : start.y;
  if (tool === 'rect') {
    return { ...base(layerId, '矩形', { x, y }, style, id), type: tool, w: width, h: height, cornerRadius: 0 };
  }
  return { ...base(layerId, '椭圆', { x: x + width / 2, y: y + height / 2 }, style, id), type: tool, rx: width / 2, ry: height / 2 };
}

export function makeText(at: Vec2, layerId: string, text: string): TextObject {
  const style = { stroke: null, strokeWidth: 0, fill: '#172545', opacity: 1, dash: null };
  return { ...base(layerId, '文字', at, style, makeId()), ...DEFAULT_TEXT, type: 'text', text };
}
