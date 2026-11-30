import { transformPoint } from './paths';
import type { Box } from './geometry';
import type { Transform, Vec2 } from './types';

export type Geometry = { x: number; y: number; width: number; height: number; rotation: number };
const boxCenter = ({ x, y, width, height }: Box) => ({ x: x + width / 2, y: y + height / 2 });

export function geometryOf(transform: Transform, box: Box, pivot: Vec2): Geometry {
  return {
    ...transformPoint(boxCenter(box), transform, pivot),
    width: box.width * Math.abs(transform.scaleX),
    height: box.height * Math.abs(transform.scaleY),
    rotation: ((transform.rotation + 180) % 360 + 360) % 360 - 180,
  };
}

export function preciseTransform(transform: Transform, box: Box, pivot: Vec2, field: keyof Geometry, value: number, locked: boolean): Transform {
  if (!Number.isFinite(value)) return transform;
  const previous = geometryOf(transform, box, pivot);
  if (Math.abs(previous[field] - value) < 0.000001) return transform;
  const target = { x: previous.x, y: previous.y };
  const next = { ...transform };
  if (field === 'width' || field === 'height') {
    if (previous[field] < 0.000001 || value < 0.01 || value > 1e7) return transform;
    const ratio = value / previous[field];
    if (locked || field === 'width') next.scaleX *= ratio;
    if (locked || field === 'height') next.scaleY *= ratio;
    if ([next.scaleX, next.scaleY].some((n) => Math.abs(n) < 0.00001 || Math.abs(n) > 1e6)) return transform;
  } else if (field === 'rotation') {
    if (Math.abs(value) > 36000) return transform;
    next.rotation = ((value + 180) % 360 + 360) % 360 - 180;
  } else {
    target[field] = value;
  }
  // 对象的真实中心和渲染锚点可能不同，尤其是路径。变换后校正原点，避免旋转或缩放时跳位。
  const center = transformPoint(boxCenter(box), next, pivot);
  next.x += target.x - center.x;
  next.y += target.y - center.y;
  return Math.abs(next.x) <= 1e8 && Math.abs(next.y) <= 1e8 ? next : transform;
}
