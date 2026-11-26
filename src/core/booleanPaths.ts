import clipping from 'polygon-clipping';
import type { MultiPolygon, Ring } from 'polygon-clipping';
import { MAX_PATH_NODES, transformPoint } from './paths';
import { lineContour } from './toPath';
import type { Contour, PathObject, Vec2 } from './types';

export type BooleanOperation = 'union' | 'intersection' | 'difference';

function cubic(from: Vec2, a: Vec2, b: Vec2, to: Vec2, t: number): Vec2 {
  const s = 1 - t;
  return { x: s ** 3 * from.x + 3 * s * s * t * a.x + 3 * s * t * t * b.x + t ** 3 * to.x,
    y: s ** 3 * from.y + 3 * s * s * t * a.y + 3 * s * t * t * b.y + t ** 3 * to.y };
}

function toPolygon(contour: Contour, object: PathObject): MultiPolygon {
  const { nodes } = contour;
  const ring: Ring = [];
  const add = (point: Vec2) => {
    const { x, y } = transformPoint(point, object.transform);
    ring.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  };
  add(nodes[0]);
  for (let index = 0; index < nodes.length; index++) {
    const from = nodes[index], to = nodes[(index + 1) % nodes.length];
    if (from.outgoing || to.incoming) {
      for (let step = 1; step < 12; step++) add(cubic(from, from.outgoing ?? from, to.incoming ?? to, to, step / 12));
    }
    add(to);
  }
  return [[ring]];
}

export function combinePaths(objects: PathObject[], operation: BooleanOperation) {
  // 弧段先转为短线段。限制边数，避免复杂外部图稿占用过多的内存和时间。
  const complexity = objects.reduce((sum, object) => sum + object.contours.reduce((n, contour) => n + contour.nodes.length, 0), 0);
  if (complexity > 1200) throw new Error('选中路径过于复杂，请分批运算。');
  if (objects.some((object) => object.fillRule === 'nonzero' && object.contours.length > 1)) {
    throw new Error('此 SVG 路径使用非零填充规则的多重轮廓，请先拆分路径后再运算。');
  }
  const polygons = objects.map((object) => object.contours.filter((contour) => contour.closed).reduce<MultiPolygon>(
    (result, contour) => clipping.xor(result, toPolygon(contour, object)), []));
  const [first, ...rest] = polygons;
  const result = clipping[operation](first, ...rest);
  const contours = result.flatMap((polygon) => polygon.map((ring) => lineContour(ring.slice(0, -1).flat(), true)));
  if (contours.reduce((sum, contour) => sum + contour.nodes.length, 0) > MAX_PATH_NODES) throw new Error('结果节点过多，请分批运算。');
  return contours;
}
