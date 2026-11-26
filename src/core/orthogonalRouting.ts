import type { Box } from './geometry';
import type { Vec2 } from './types';

export type Port = { point: Vec2; outward: Vec2; bounds: Box };

const spacing = 18;
const epsilon = 1e-7;

function exit(port: Port, clearance: number): Vec2 {
  const { point, outward, bounds } = port;
  if (outward.x > 0) return { x: Math.max(point.x, bounds.x + bounds.width) + clearance, y: point.y };
  if (outward.x < 0) return { x: Math.min(point.x, bounds.x) - clearance, y: point.y };
  if (outward.y > 0) return { x: point.x, y: Math.max(point.y, bounds.y + bounds.height) + clearance };
  return { x: point.x, y: Math.min(point.y, bounds.y) - clearance };
}

function same(a: Vec2, b: Vec2) { return Math.abs(a.x - b.x) < epsilon && Math.abs(a.y - b.y) < epsilon; }

function compact(points: Vec2[]): Vec2[] {
  const result: Vec2[] = [];
  for (const point of points) {
    const before = result.at(-2), last = result.at(-1);
    if (last && same(last, point)) continue;
    // 同向直线合并为一段，折回的转点仍需保留。
    if (before && last && ((before.x === last.x && last.x === point.x && (last.y - before.y) * (point.y - last.y) > 0)
      || (before.y === last.y && last.y === point.y && (last.x - before.x) * (point.x - last.x) > 0))) result.pop();
    result.push(point);
  }
  return result;
}

function crosses(a: Vec2, b: Vec2, box: Box): boolean {
  if (a.x === b.x) {
    return a.x > box.x + epsilon && a.x < box.x + box.width - epsilon
      && Math.max(a.y, b.y) > box.y + epsilon && Math.min(a.y, b.y) < box.y + box.height - epsilon;
  }
  return a.y > box.y + epsilon && a.y < box.y + box.height - epsilon
    && Math.max(a.x, b.x) > box.x + epsilon && Math.min(a.x, b.x) < box.x + box.width - epsilon;
}

function dot(from: Vec2, to: Vec2, direction: Vec2) {
  return (to.x - from.x) * direction.x + (to.y - from.y) * direction.y;
}

function clearanceBetween(source: Port, target: Port) {
  if (source.outward.x !== -target.outward.x || source.outward.y !== -target.outward.y) return spacing;
  const a = exit(source, 0), b = exit(target, 0);
  const gap = dot(a, b, source.outward);
  // 面对面的两个节点靠得很近时缩短引出段，避免折线在夹缝里折返。
  return gap > epsilon ? Math.min(spacing, gap / 3) : spacing;
}

export function orthogonalRoute(source: Port, target: Port): Vec2[] {
  const clearance = clearanceBetween(source, target);
  const start = exit(source, clearance), end = exit(target, clearance);
  const boxes = [source.bounds, target.bounds];
  const xChannels = [start.x, end.x, (start.x + end.x) / 2,
    Math.min(...boxes.map((box) => box.x)) - spacing,
    Math.max(...boxes.map((box) => box.x + box.width)) + spacing];
  const yChannels = [start.y, end.y, (start.y + end.y) / 2,
    Math.min(...boxes.map((box) => box.y)) - spacing,
    Math.max(...boxes.map((box) => box.y + box.height)) + spacing];
  const candidates = [
    ...xChannels.map((x) => compact([start, { x, y: start.y }, { x, y: end.y }, end])),
    ...yChannels.map((y) => compact([start, { x: start.x, y }, { x: end.x, y }, end])),
  ];

  let best = candidates[0];
  let bestCrossings = Infinity, bestReversals = Infinity, bestLength = Infinity;
  for (const points of candidates) {
    let intersections = 0, length = 0;
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1], b = points[index];
      intersections += boxes.filter((box) => crosses(a, b, box)).length;
      length += Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    }
    const reversals = points.length < 2 ? 0 : Number(dot(start, points[1], source.outward) < -epsilon)
      + Number(dot(end, points.at(-2)!, target.outward) < -epsilon);
    // 避开连接节点优先，其次沿端点朝向引出，再选短且转弯少的走线。
    const cost = length + 4 * points.length;
    if (intersections > bestCrossings || (intersections === bestCrossings && reversals > bestReversals)
      || (intersections === bestCrossings && reversals === bestReversals && cost >= bestLength)) continue;
    best = points;
    bestCrossings = intersections;
    bestReversals = reversals;
    bestLength = cost;
  }

  return compact([source.point, ...best, target.point]);
}
