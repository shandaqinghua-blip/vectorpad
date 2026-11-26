import { centerTransform, pointBounds, simplifyPoints } from '../core/geometry';
import type { Box } from '../core/geometry';
import { objectLabel } from '../core/labels';
import { pathData, shapeOutline } from '../core/paths';
import { arrowHeadSize, isConnector, resolveConnector, routingObstacles } from '../core/connectors';
import type { DrawObject, PageContent, TextObject } from '../core/types';

type TextMetrics = (text: TextObject) => { width: number; height: number };
const fallbackMetrics: TextMetrics = (object) => ({
  width: Math.max(...object.text.split('\n').map((line) => line.length)) * object.fontSize * 0.6,
  height: object.text.split('\n').length * object.fontSize * object.lineHeight,
});

const xml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[character]!);
const n = (value: number) => Math.round(value * 1e5) / 1e5;

function exportObject(object: DrawObject, measure: TextMetrics) {
  const { style, transform } = object;
  if (!object.visible || (object.type !== 'image' && !style.stroke && !style.fill && !object.label) || style.opacity === 0) return '';
  const stroke = ` stroke="${xml(style.stroke ?? 'none')}" stroke-width="${n(style.strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"${style.dash?.length ? ` stroke-dasharray="${style.dash.join(' ')}"` : ''}`;
  const paint = ` fill="${xml(style.fill ?? 'none')}"${stroke}`;
  let pivot = { x: 0, y: 0 };
  let shape;
  switch (object.type) {
    case 'rect': {
      const { w, h, variant } = object;
      pivot = { x: w / 2, y: h / 2 };
      shape = variant === 'diamond' || variant === 'parallelogram' ?
        `<polygon points="${shapeOutline(variant, w, h).map(n).join(' ')}"${paint}/>` :
        `<rect width="${n(w)}" height="${n(h)}" rx="${n(variant === 'terminator' ? h / 2 : object.cornerRadius)}"${paint}/>`;
      if (variant === 'swimlane') {
        const y = n(Math.min(36, h / 3));
        shape += `<line x1="0" x2="${n(w)}" y1="${y}" y2="${y}"${stroke}/>`;
      }
      break;
    }
    case 'path':
      shape = `<path d="${pathData(object.contours, (value) => String(n(value)))}" fill-rule="${object.fillRule ?? 'evenodd'}"${paint}/>`;
      break;
    case 'image':
      pivot = { x: object.w / 2, y: object.h / 2 };
      shape = `<image width="${n(object.w)}" height="${n(object.h)}" href="${xml(object.src)}"/>`;
      break;
    case 'ellipse':
      shape = `<ellipse rx="${n(object.rx)}" ry="${n(object.ry)}"${paint}/>`;
      break;
    case 'text': {
      const { width, height } = measure(object);
      pivot = { x: width / 2, y: height / 2 };
      const anchor = { left: 'start', center: 'middle', right: 'end' }[object.align];
      const x = object.align === 'left' ? 0 : object.align === 'center' ? width / 2 : width;
      const dy = object.fontSize * object.lineHeight;
      const lines = object.text.split('\n').map((line, i) => `<tspan x="${n(x)}" y="${n(dy * i + (dy - object.fontSize) / 2)}">${xml(line)}</tspan>`).join('');
      shape = `<text font-family="${xml(object.fontFamily)}" font-size="${n(object.fontSize)}" font-weight="${object.fontWeight}" text-anchor="${anchor}" dominant-baseline="text-before-edge" xml:space="preserve"${paint}>${lines}</text>`;
      break;
    }
    default: {
      const { points } = object;
      const box = pointBounds(points);
      pivot = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      if (object.type === 'line' && points.length === 4) {
        shape = `<line x1="${n(points[0])}" y1="${n(points[1])}" x2="${n(points[2])}" y2="${n(points[3])}"${stroke}/>`;
        break;
      }
      const exportPoints = object.type === 'freehand' ? simplifyPoints(points, 0.5 / Math.max(Math.abs(transform.scaleX), Math.abs(transform.scaleY))) : points;
      const path = exportPoints.map((value, index) => index % 2 ? `${n(value)} ` : `${index === 0 ? 'M' : 'L'}${n(value)} `).join('').trim();
      shape = `<path d="${path}" fill="none"${stroke}/>`;
      if (object.type === 'arrow' && style.stroke) {
        const x = points.at(-2)!, y = points.at(-1)!;
        const angle = Math.atan2(y - points.at(-3)!, x - points.at(-4)!);
        const size = arrowHeadSize(object);
        const tailX = x - Math.cos(angle) * size, tailY = y - Math.sin(angle) * size;
        const offsetX = Math.sin(angle) * size / 2, offsetY = Math.cos(angle) * size / 2;
        shape += `<path d="M${n(x)} ${n(y)} L${n(tailX + offsetX)} ${n(tailY - offsetY)} L${n(tailX - offsetX)} ${n(tailY + offsetY)} Z" fill="${xml(style.stroke)}"/>`;
      }
    }
  }
  const label = objectLabel(object);
  if (label) {
    if (label.backdrop) shape += `<rect x="${n(label.x)}" y="${n(label.y)}" width="${n(label.width)}" height="${n(label.height)}" rx="4" fill="#FFFFFF"/>`;
    shape += `<svg x="${n(label.x)}" y="${n(label.y)}" width="${n(label.width)}" height="${n(label.height)}" overflow="hidden"><text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" font-size="${n(label.fontSize)}" font-family="system-ui" fill="#172545">${xml(label.text)}</text></svg>`;
  }
  const center = centerTransform(transform, pivot);
  return `<g transform="translate(${n(center.x)} ${n(center.y)}) rotate(${n(transform.rotation)}) scale(${n(transform.scaleX)} ${n(transform.scaleY)}) translate(${n(-pivot.x)} ${n(-pivot.y)})" opacity="${n(style.opacity)}">${shape}</g>`;
}

export function exportSvg(doc: PageContent & { name: string }, measure: TextMetrics = fallbackMetrics, transparent = false,
  area?: { bounds: Box; ids: ReadonlySet<string> }) {
  const { background } = doc.canvas;
  const { x, y, width, height } = area?.bounds ?? { x: 0, y: 0, ...doc.canvas };
  const backdrop = transparent || background === 'transparent' ? '' : `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${xml(background)}"/>`;
  const obstacles = Object.values(doc.objects).some((object) => isConnector(object) && object.binding.route === 'orthogonal') ?
    routingObstacles(doc.objects, doc.layers) : undefined;
  let count = 0;
  const groups = doc.layers.filter((layer) => layer.visible && layer.opacity > 0).map((layer) => {
    const content = doc.zOrder[layer.id].filter((id) => !area || area.ids.has(id)).map((id) => {
      const object = doc.objects[id];
      return exportObject(isConnector(object) ? resolveConnector(object, doc.objects, obstacles) : object, measure);
    }).filter(Boolean);
    count += content.length;
    return `<g opacity="${n(layer.opacity)}">${content.join('\n')}</g>`;
  });
  return { count, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}" overflow="hidden"><title>${xml(doc.name)}</title>${backdrop}${groups.join('\n')}</svg>\n` };
}
