import type { Transform, Vec2 } from './types';

export type Box = Vec2 & { width: number; height: number };
export type Camera = Vec2 & { zoom: number };

export function boxBetween(start: Vec2, end: Vec2): Box {
  return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
}

export function pointBounds(points: number[]): Box {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    minX = Math.min(minX, points[i]);
    minY = Math.min(minY, points[i + 1]);
    maxX = Math.max(maxX, points[i]);
    maxY = Math.max(maxY, points[i + 1]);
  }
  return boxBetween({ x: minX, y: minY }, { x: maxX, y: maxY });
}

export function intersects(a: Box, b: Box): boolean {
  return a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height;
}

export function screenToWorld(screen: Vec2, camera: Camera): Vec2 {
  return { x: (screen.x - camera.x) / camera.zoom, y: (screen.y - camera.y) / camera.zoom };
}

export function zoomAt(camera: Camera, screen: Vec2, zoom: number): Camera {
  const clamped = Math.max(0.1, Math.min(8, zoom));
  const world = screenToWorld(screen, camera);
  // 缩放前后鼠标下的画布坐标相同，方便在局部继续精细绘制。
  return { x: screen.x - world.x * clamped, y: screen.y - world.y * clamped, zoom: clamped };
}

export function fitCamera(view: { width: number; height: number }, canvas: { width: number; height: number }, actual = false): Camera {
  const zoom = actual ? 1 : Math.max(0.1, Math.min(1, (view.width - 80) / canvas.width, (view.height - 80) / canvas.height));
  return { x: (view.width - canvas.width * zoom) / 2, y: (view.height - canvas.height * zoom) / 2, zoom };
}

export function centerTransform(transform: Transform, pivot: Vec2): Vec2 {
  return { x: transform.x + pivot.x * transform.scaleX, y: transform.y + pivot.y * transform.scaleY };
}

export function snapAngle(start: Vec2, end: Vec2): Vec2 {
  const dx = end.x - start.x, dy = end.y - start.y;
  const radius = Math.hypot(dx, dy);
  const step = Math.PI / 12;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: start.x + Math.cos(angle) * radius, y: start.y + Math.sin(angle) * radius };
}

export function simplifyPoints(points: number[], tolerance: number): number[] {
  if (points.length <= 4) return points;
  const end = points.length - 2;
  const retained = new Set([0, end]);
  const ranges: [number, number][] = [[0, end]];
  // 用栈逐段找偏离直线最远的点。误差上限保持稳定，直线上的冗余采样可以删除。
  while (ranges.length) {
    const [start, finish] = ranges.pop()!;
    const dx = points[finish] - points[start], dy = points[finish + 1] - points[start + 1];
    const lengthSquared = dx * dx + dy * dy;
    let farthest = -1, maximum = tolerance ** 2;
    for (let index = start + 2; index < finish; index += 2) {
      const x = points[index] - points[start], y = points[index + 1] - points[start + 1];
      const fraction = lengthSquared ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared)) : 0;
      const distance = (x - fraction * dx) ** 2 + (y - fraction * dy) ** 2;
      if (distance > maximum) { maximum = distance; farthest = index; }
    }
    if (farthest !== -1) {
      retained.add(farthest);
      ranges.push([start, farthest], [farthest, finish]);
    }
  }
  return [...retained].sort((a, b) => a - b).flatMap((index) => [points[index], points[index + 1]]);
}
