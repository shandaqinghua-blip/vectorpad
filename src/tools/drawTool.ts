import { makeId } from '../core/doc';
import { pathBounds } from '../core/paths';
import { snapAngle } from '../core/geometry';
import { DEFAULT_TEXT } from '../core/types';
import type { Contour, DrawObject, ObjectStyle, PathObject, ShapeVariant, TextObject, Vec2 } from '../core/types';

export type ShapeTool = 'rect' | 'ellipse' | 'line' | 'arrow' | 'freehand';
export type Tool = ShapeTool | 'select' | 'text' | 'hand' | 'connector' | 'pen' | 'nodes';
export type Draft = { tool: ShapeTool; start: Vec2; end: Vec2; points: number[]; shift: boolean; variant?: ShapeVariant };

export const TOOLS = [
  ['select', '选择', 'V'], ['rect', '矩形', 'R'], ['ellipse', '椭圆', 'O'], ['line', '直线', 'L'],
  ['arrow', '箭头', 'A'], ['connector', '连线', 'C'], ['freehand', '画笔', 'P'], ['text', '文字', 'T'], ['hand', '抓手', 'H'],
  ['pen', '钢笔', 'B'], ['nodes', '节点', 'N'],
] as const;

export const SHAPE_NAMES: Record<ShapeVariant, string> = {
  diamond: '判断菱形', parallelogram: '输入输出', terminator: '开始 / 结束', swimlane: '泳道',
};

export function startDraft(tool: ShapeTool, point: Vec2, variant?: ShapeVariant): Draft {
  return { tool, start: point, end: point, points: [0, 0], shift: false, variant };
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

export function objectBase(layerId: string, name: string, at: Vec2, style: ObjectStyle, id: string) {
  return { id, layerId, name, transform: { ...at, rotation: 0, scaleX: 1, scaleY: 1 }, style, visible: true, locked: false };
}

export function makeShape(draft: Draft, layerId: string, style: ObjectStyle, id = makeId()): DrawObject | null {
  const { tool, start, end, shift } = draft;
  if (tool === 'freehand') {
    if (draft.points.length < 4) return null;
    const stroke = { ...style, stroke: style.stroke ?? style.fill ?? '#2563EB', fill: null };
    return { ...objectBase(layerId, '画笔', start, stroke, id), type: tool, points: draft.points, tension: 0 };
  }
  if (tool === 'line' || tool === 'arrow') {
    if (Math.hypot(end.x - start.x, end.y - start.y) < 2) return null;
    const target = shift ? snapAngle(start, end) : end;
    const points = [0, 0, target.x - start.x, target.y - start.y];
    const stroke = { ...style, stroke: style.stroke ?? style.fill ?? '#2563EB', fill: null };
    return tool === 'line'
      ? { ...objectBase(layerId, '直线', start, stroke, id), type: tool, points }
      : { ...objectBase(layerId, '箭头', start, stroke, id), type: tool, points, headSize: 12 };
  }

  const dx = end.x - start.x, dy = end.y - start.y;
  const width = shift ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.abs(dx);
  const height = shift ? width : Math.abs(dy);
  if (width < 2 || height < 2) return null;
  // 拖向左上时仍保存正宽高，避免拖拽方向改变图元的变换语义。
  const x = dx < 0 ? start.x - width : start.x, y = dy < 0 ? start.y - height : start.y;
  if (tool === 'rect') {
    const variant = draft.variant;
    return { ...objectBase(layerId, variant ? SHAPE_NAMES[variant] : '矩形', { x, y }, style, id), type: tool, w: width, h: height,
      cornerRadius: 0, ...(variant ? { variant } : {}) };
  }
  return { ...objectBase(layerId, '椭圆', { x: x + width / 2, y: y + height / 2 }, style, id), type: tool, rx: width / 2, ry: height / 2 };
}

export function makePath(contours: Contour[], layerId: string, style: ObjectStyle, name = '路径'): PathObject {
  const { x, y } = pathBounds(contours);
  const local = (point: Vec2) => ({ x: point.x - x, y: point.y - y });
  return { ...objectBase(layerId, name, { x, y }, style, makeId()), type: 'path',
    contours: contours.map(({ closed, nodes }) => ({ closed, nodes: nodes.map((node) => ({ ...local(node),
      ...(node.incoming ? { incoming: local(node.incoming) } : {}),
      ...(node.outgoing ? { outgoing: local(node.outgoing) } : {}),
    })) })) };
}

export function makeText(at: Vec2, layerId: string, text: string): TextObject {
  const style = { stroke: null, strokeWidth: 0, fill: '#172545', opacity: 1, dash: null };
  return { ...objectBase(layerId, '文字', at, style, makeId()), ...DEFAULT_TEXT, type: 'text', text };
}
