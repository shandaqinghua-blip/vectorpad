import type { Box } from './geometry';
import type { Vec2 } from './types';

export type Port = { point: Vec2; outward: Vec2; bounds: Box };

function distanceToMidpoint(box: Box, start: Vec2, end: Vec2) {
  return Math.abs(box.x + box.width / 2 - (start.x + end.x) / 2) + Math.abs(box.y + box.height / 2 - (start.y + end.y) / 2);
}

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

export function orthogonalRoute(source: Port, target: Port, obstacles: Box[] = [], waypoints?: Vec2[]): Vec2[] {
  const clearance = clearanceBetween(source, target);
  const start = exit(source, clearance), end = exit(target, clearance);
  // 限制产生候选走廊的障碍数，画布越大也不会创建一整张网格。
  const boxes = [source.bounds, target.bounds, ...obstacles];
  // 对齐的连接通常是一条直线。先验证这条最短路径，只有受到阻挡才构造绕行候选。
  if (!waypoints?.length && (start.x === end.x || start.y === end.y)
    && dot(start, end, source.outward) >= 0 && dot(end, start, target.outward) >= 0
    && !boxes.some((box) => crosses(start, end, box))) {
    return compact([source.point, start, end, target.point]);
  }
  const nearest = obstacles.length > 12 ? [...obstacles].sort((a, b) => distanceToMidpoint(a, start, end) - distanceToMidpoint(b, start, end)).slice(0, 12) : obstacles;
  const xEdges = nearest.flatMap(({ x, width }) => [x - spacing, x + width + spacing]);
  const yEdges = nearest.flatMap(({ y, height }) => [y - spacing, y + height + spacing]);
  const xLimits = boxes.reduce(([low, high], box) => [Math.min(low, box.x), Math.max(high, box.x + box.width)], [start.x, end.x].sort((a, b) => a - b));
  const yLimits = boxes.reduce(([low, high], box) => [Math.min(low, box.y), Math.max(high, box.y + box.height)], [start.y, end.y].sort((a, b) => a - b));
  const xChannels = [start.x, end.x, (start.x + end.x) / 2, xLimits[0] - spacing, xLimits[1] + spacing, ...xEdges];
  const yChannels = [start.y, end.y, (start.y + end.y) / 2, yLimits[0] - spacing, yLimits[1] + spacing, ...yEdges];
  if (waypoints?.length) {
    const manual = [start];
    for (const b of [...waypoints, end]) {
      const a = manual.at(-1)!;
      const horizontal = { x: b.x, y: a.y }, vertical = { x: a.x, y: b.y };
      const collisions = (turn: Vec2) => boxes.filter((box) => crosses(a, turn, box) || crosses(turn, b, box)).length;
      manual.push(collisions(horizontal) <= collisions(vertical) ? horizontal : vertical, b);
    }
    return compact([source.point, ...manual, target.point]);
  }
  const candidates = [
    ...xChannels.map((x) => compact([start, { x, y: start.y }, { x, y: end.y }, end])),
    ...yChannels.map((y) => compact([start, { x: start.x, y }, { x: end.x, y }, end])),
  ];

  // 两端朝向相同且隔着障碍时，四段路径可以先沿侧边绕开再回到终点。
  if (nearest.length) {
    for (const y of [yLimits[0] - spacing, yLimits[1] + spacing]) {
      for (const x of [xLimits[0] - spacing, xLimits[1] + spacing]) {
        candidates.push(compact([start, { x, y: start.y }, { x, y }, { x: end.x, y }, end]));
        candidates.push(compact([start, { x: start.x, y }, { x, y }, { x, y: end.y }, end]));
      }
    }
  }
  let best = candidates[0];
  let bestCrossings = Infinity, bestReversals = Infinity, bestLength = Infinity;
  for (const points of candidates) {
    let intersections = 0, length = 0;
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1], b = points[index];
      for (const box of boxes) if (crosses(a, b, box)) intersections++;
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
