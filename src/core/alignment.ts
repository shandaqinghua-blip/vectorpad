import type { Box } from './geometry';
import type { Vec2 } from './types';

export type Guides = Partial<Vec2>;
export type Axis = keyof Vec2;
export type Arrange = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' | 'distributeX' | 'distributeY';

export function gridSpacing(zoom: number) { return zoom < 0.35 ? 32 : 8; }

function size(box: Box, axis: Axis) { return axis === 'x' ? box.width : box.height; }

function anchors(box: Box, axis: Axis) {
  const start = box[axis];
  const length = size(box, axis);
  return [start, start + length / 2, start + length];
}

export function boundsUnion(boxes: Box[]): Box {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const box of boxes) {
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function snapTargets(width: number, height: number, objects: Box[]): { x: number[]; y: number[] } {
  return { x: [width / 2, 0, width, ...objects.flatMap((box) => anchors(box, 'x'))],
    y: [height / 2, 0, height, ...objects.flatMap((box) => anchors(box, 'y'))] };
}

function axisSnap(moving: number[], targets: number[], tolerance: number, grid: number) {
  let nearest: { offset: number; guide?: number } | undefined;
  for (const target of targets) {
    for (const anchor of moving) {
      const offset = target - anchor;
      if (Math.abs(offset) <= tolerance && (!nearest || Math.abs(offset) < Math.abs(nearest.offset))) nearest = { offset, guide: target };
    }
  }
  if (nearest || !grid) return nearest;
  const anchor = moving[0];
  const offset = Math.round(anchor / grid) * grid - anchor;
  return Math.abs(offset) <= tolerance ? { offset } : undefined;
}

export function snapBounds(box: Box, targets: { x: number[]; y: number[] }, zoom: number, showGrid: boolean, axes: Axis[] = ['x', 'y']) {
  // 把六个屏幕像素转换为世界单位，使缩放时的吸附手感一致。
  const tolerance = 6 / zoom;
  const grid = showGrid ? gridSpacing(zoom) : 0;
  const offset = { x: 0, y: 0 };
  const guides: Guides = {};
  for (const axis of axes) {
    const result = axisSnap(anchors(box, axis), targets[axis], tolerance, grid);
    if (!result) continue;
    offset[axis] = result.offset;
    if (result.guide !== undefined) guides[axis] = result.guide;
  }
  return { offset, guides };
}

const arrangeAxes = {
  left: ['x', 0], center: ['x', 1], right: ['x', 2],
  top: ['y', 0], middle: ['y', 1], bottom: ['y', 2],
} as const;

export function arrangeBoxes(boxes: ReadonlyMap<string, Box>, action: Arrange): Map<string, Vec2> {
  const changes = new Map<string, Vec2>();
  if (boxes.size < 2) return changes;
  if (action === 'distributeX' || action === 'distributeY') {
    if (boxes.size < 3) return changes;
    const axis = action === 'distributeX' ? 'x' : 'y';
    const sorted = [...boxes].sort((a, b) => a[1][axis] - b[1][axis]);
    const [first] = sorted;
    const last = sorted.at(-1)!;
    const total = sorted.reduce((sum, [, box]) => sum + size(box, axis), 0);
    const gap = (last[1][axis] + size(last[1], axis) - first[1][axis] - total) / (sorted.length - 1);
    let position = first[1][axis] + size(first[1], axis) + gap;
    for (const [id, box] of sorted.slice(1, -1)) {
      changes.set(id, { x: 0, y: 0, [axis]: position - box[axis] });
      position += size(box, axis) + gap;
    }
  } else {
    const [axis, edge] = arrangeAxes[action];
    const target = anchors(boundsUnion([...boxes.values()]), axis)[edge];
    for (const [id, box] of boxes) changes.set(id, { x: 0, y: 0, [axis]: target - anchors(box, axis)[edge] });
  }
  return changes;
}
