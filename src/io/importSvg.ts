import svgpath from 'svgpath';
import { pathBounds, MAX_PATH_NODES } from '../core/paths';
import { ellipseContour, lineContour, roundedRectangle } from '../core/toPath';
import type { Contour, Doc, DrawObject, ObjectStyle, PathNode, PathObject, Vec2 } from '../core/types';
import { makePath } from '../tools/drawTool';

const svgNamespace = 'http://www.w3.org/2000/svg';
const numeric = /[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi;
const readNumbers = (value: string) => (value.match(numeric) ?? []).map(Number);
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function pathContours(data: string) {
  const contours: Contour[] = [];
  let nodes: PathNode[] = [];
  const parsed = svgpath(data).abs().unshort().unarc();
  if ((parsed as unknown as { err?: string }).err) throw new Error('SVG 中存在无法解析的路径。');
  function finish(closed: boolean) {
    if (closed && nodes.length > 2) {
      const head = nodes[0], tail = nodes.at(-1)!;
      if (head.x === tail.x && head.y === tail.y) { head.incoming = tail.incoming; nodes.pop(); }
    }
    if (nodes.length > 1) contours.push({ nodes, closed });
    nodes = [];
  }
  parsed.iterate((segment, _index, x, y) => {
    if (!nodes.length && segment[0] !== 'M' && segment[0] !== 'Z' && segment[0] !== 'z') nodes.push({ x, y });
    switch (segment[0]) {
      case 'M': finish(false); nodes.push({ x: segment[1], y: segment[2] }); break;
      case 'L': nodes.push({ x: segment[1], y: segment[2] }); break;
      case 'H': nodes.push({ x: segment[1], y }); break;
      case 'V': nodes.push({ x, y: segment[1] }); break;
      case 'C':
        nodes.at(-1)!.outgoing = { x: segment[1], y: segment[2] };
        nodes.push({ x: segment[5], y: segment[6], incoming: { x: segment[3], y: segment[4] } });
        break;
      case 'Q': {
        const [, qx, qy, ex, ey] = segment;
        nodes.at(-1)!.outgoing = { x: (x + 2 * qx) / 3, y: (y + 2 * qy) / 3 };
        nodes.push({ x: ex, y: ey, incoming: { x: (ex + 2 * qx) / 3, y: (ey + 2 * qy) / 3 } });
        break;
      }
      case 'Z': case 'z': finish(true); break;
    }
  });
  finish(false);
  return contours;
}

function contoursOf(node: Element) {
  const get = (name: string) => Number((node.getAttribute(name) ?? '').replace(/px$/i, '')) || 0;
  switch (node.localName) {
    case 'path': return pathContours(node.getAttribute('d') ?? '');
    case 'rect': {
      const w = get('width'), h = get('height'), x = get('x'), y = get('y');
      const rx = node.hasAttribute('rx') ? get('rx') : get('ry');
      const ry = node.hasAttribute('ry') ? get('ry') : rx;
      return w > 0 && h > 0 ? shift([roundedRectangle(w, h, rx, ry)], x, y) : [];
    }
    case 'ellipse': case 'circle': {
      const rx = get(node.localName === 'circle' ? 'r' : 'rx'), ry = get(node.localName === 'circle' ? 'r' : 'ry');
      return rx > 0 && ry > 0 ? shift([ellipseContour(rx, ry)], get('cx'), get('cy')) : [];
    }
    case 'line': return [lineContour([get('x1'), get('y1'), get('x2'), get('y2')], false)];
    case 'polyline': case 'polygon': {
      const coords = readNumbers(node.getAttribute('points') ?? '');
      return coords.length >= 4 && coords.length % 2 === 0 ? [lineContour(coords, node.localName === 'polygon')] : [];
    }
    default: return undefined;
  }
}

function mapContours(contours: Contour[], map: (point: Vec2) => Vec2): Contour[] {
  return contours.map(({ closed, nodes }) => ({ closed, nodes: nodes.map((node) => ({
    ...map(node), ...(node.incoming ? { incoming: map(node.incoming) } : {}),
    ...(node.outgoing ? { outgoing: map(node.outgoing) } : {}),
  })) }));
}

function shift(contours: Contour[], x: number, y: number) {
  return mapContours(contours, (point) => ({ x: point.x + x, y: point.y + y }));
}

function svgTransform(value: string) {
  let matrix = new DOMMatrix();
  for (const [, name, args] of value.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
    const values = readNumbers(args);
    const [x = 0, y = 0, z = 0] = values;
    switch (name) {
      case 'matrix': if (values.length === 6) matrix = matrix.multiply(new DOMMatrix(values)); break;
      case 'translate': matrix = matrix.translate(x, y); break;
      case 'scale': matrix = matrix.scale(x, values[1] ?? x); break;
      case 'rotate': matrix = matrix.translate(y, z).rotate(x).translate(-y, -z); break;
      case 'skewX': matrix = matrix.skewX(x); break;
      case 'skewY': matrix = matrix.skewY(x); break;
    }
  }
  return matrix;
}

export function importSvg(source: string, doc: Doc, layerId: string) {
  const xml = new DOMParser().parseFromString(source, 'image/svg+xml');
  const root = xml.documentElement;
  if (root.localName !== 'svg' || root.namespaceURI !== svgNamespace || xml.doctype || xml.querySelector('parsererror')) {
    throw new Error('文件不是受支持的 SVG。');
  }
  const context = document.createElement('canvas').getContext('2d')!;
  const shapes: { contours: Contour[]; style: ObjectStyle; fillRule: PathObject['fillRule'] }[] = [];
  let skipped = 0, count = 0, nodeCount = 0;
  const inherited = new Set(['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'fill-rule', 'display', 'visibility', 'color']);
  function paint(raw: string, current: string) {
    const value = raw === 'currentColor' ? current : raw;
    if (value === 'none' || value === 'transparent') return null;
    context.fillStyle = '#010203'; context.fillStyle = value;
    if (!/^#[\da-f]{6}$/i.test(context.fillStyle)) { skipped++; return null; }
    if (context.fillStyle === '#010203') {
      context.fillStyle = '#040506'; context.fillStyle = value;
      if (context.fillStyle === '#040506') { skipped++; return null; }
    }
    return context.fillStyle.toUpperCase();
  }
  function walk(element: Element, parent: DOMMatrix, previous: Record<string, string>, alpha: number, depth: number) {
    if (++count > 3000 || depth > 36) throw new Error('SVG 层级或元素太多，请先简化。');
    if (element.namespaceURI !== svgNamespace || ['defs', 'title', 'desc', 'metadata'].includes(element.localName)) return;
    const declarations = { ...previous };
    for (const name of [...inherited, 'opacity']) {
      const next = element.getAttribute(name);
      if (next !== null) declarations[name] = next;
    }
    for (const rule of (element.getAttribute('style') ?? '').split(';')) {
      const at = rule.indexOf(':');
      if (at < 0) continue;
      const key = rule.slice(0, at).trim();
      if (inherited.has(key) || key === 'opacity') declarations[key] = rule.slice(at + 1).trim();
    }
    if (declarations.display === 'none' || declarations.visibility === 'hidden') return;
    const opacity = alpha * clamp(Number(declarations.opacity ?? '1') || 0, 0, 1);
    delete declarations.opacity;
    const matrix = parent.multiply(svgTransform(element.getAttribute('transform') ?? ''));
    if (['clip-path', 'filter', 'mask'].some((key) => element.hasAttribute(key))) skipped++;
    if (element === root || element.localName === 'g' || element.localName === 'a') {
      for (const child of Array.from(element.children)) walk(child, matrix, declarations, opacity, depth + 1);
      return;
    }
    const contours = contoursOf(element);
    if (!contours) { skipped++; return; }
    if (!contours.length) return;
    const mapped = mapContours(contours, (point) => {
      const { x, y } = matrix.transformPoint(point);
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e8 || Math.abs(y) > 1e8) throw new Error('SVG 坐标超出范围。');
      return { x, y };
    });
    const nodes = mapped.reduce((sum, contour) => sum + contour.nodes.length, 0);
    nodeCount += nodes;
    if (nodes > MAX_PATH_NODES || nodeCount > 14000 || shapes.length >= 500) throw new Error('SVG 图形过多，请先拆分。');
    const stroke = paint(declarations.stroke ?? 'none', declarations.color ?? 'black');
    const fill = element.localName === 'line' ? null : paint(declarations.fill ?? 'black', declarations.color ?? 'black');
    if (!stroke && !fill) return;
    const lineScale = Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c)) || 1;
    const strokeWidth = clamp((Number.parseFloat(declarations['stroke-width'] ?? '1') || 0) * lineScale, 0, 20);
    const dash = declarations['stroke-dasharray'] ? readNumbers(declarations['stroke-dasharray']).slice(0, 12)
      .map((value) => clamp(value * lineScale, 0, 1000)) : null;
    shapes.push({ contours: mapped, style: { fill, stroke, strokeWidth, opacity, dash },
      fillRule: declarations['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero' });
  }
  walk(root, new DOMMatrix(), {}, 1, 0);
  if (!shapes.length) throw new Error('SVG 没有可编辑的基础形状或路径。');
  const bounds = pathBounds(shapes.flatMap(({ contours }) => contours));
  const scale = Math.min(10, doc.canvas.width * 0.8 / Math.max(1, bounds.width), doc.canvas.height * 0.8 / Math.max(1, bounds.height));
  const offX = (doc.canvas.width - bounds.width * scale) / 2, offY = (doc.canvas.height - bounds.height * scale) / 2;
  const objects: DrawObject[] = shapes.map(({ contours, style, fillRule }, index) => ({
    ...makePath(mapContours(contours, ({ x, y }) => ({
      x: offX + (x - bounds.x) * scale, y: offY + (y - bounds.y) * scale,
    })), layerId, { ...style, strokeWidth: clamp(style.strokeWidth * scale, 0, 20) }, `SVG 路径 ${index + 1}`),
    fillRule,
  }));
  return { objects, warning: skipped ? '已导入可编辑图形。文本、渐变、滤镜等复杂 SVG 内容可能被跳过或简化。' : undefined };
}
