import { labelPosition } from './paths';
import type { DrawObject } from './types';

export function objectLabel(object: DrawObject) {
  if (!object.label || (object.type !== 'rect' && object.type !== 'ellipse' && object.type !== 'arrow')) return;
  const swimlane = object.type === 'rect' && object.variant === 'swimlane';
  const arrow = object.type === 'arrow';
  const text = object.label.replace(/\s+/g, ' ');
  const center = object.type === 'rect' ? { x: object.w / 2, y: swimlane ? Math.min(36, object.h / 3) / 2 : object.h / 2 } :
    arrow ? labelPosition(object.points) : { x: 0, y: 0 };
  const available = object.type === 'rect' ? object.w * (object.variant === 'diamond' ? 0.58 : 0.82) :
    object.type === 'ellipse' ? object.rx * 1.5 : Math.min(250, Math.max(30, [...text].reduce((n, char) => n + (/[^\x00-\x7f]/.test(char) ? 15 : 8), 0) + 12));
  const height = object.type === 'rect' ? Math.min(24, swimlane ? object.h / 3 : object.h) : arrow ? 24 : Math.min(24, object.ry * 1.5);
  if (height < 8 || available < 12) return;
  const width = available;
  const x = center.x - width / 2, y = center.y - height / 2;
  return { x, y, width, height, center, text, fontSize: Math.min(15, height * 0.7), backdrop: arrow,
    bounds: { x: x + 4, y, width: width - 8, height } };
}
