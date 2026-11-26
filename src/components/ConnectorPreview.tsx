import type { ConnectorPreview as Preview } from './useConnectorTool';
import { arrowHeadSize } from '../core/connectors';
import { Arrow, Circle } from './konva';

export function ConnectorPreview({ preview, zoom }: { preview: Preview; zoom: number }) {
  const { origin, path, anchors } = preview;
  const points = path?.flatMap(({ x, y }) => [x, y]);
  const head = points && points.length >= 4 ? arrowHeadSize({ points, headSize: 8 / zoom }) : 0;
  return <>
    {points && points.length >= 4 && <Arrow points={points} fill="#2563EB" stroke="#2563EB"
      strokeWidth={1.5 / zoom} pointerWidth={head} pointerLength={head} dash={[5 / zoom, 4 / zoom]} listening={false} />}
    {anchors?.map(({ x, y }, index) => <Circle key={index} x={x} y={y} radius={4 / zoom} fill="#FFFFFF" stroke="#2563EB" strokeWidth={1.5 / zoom} listening={false} />)}
    {origin && <Circle {...origin} radius={4 / zoom} fill="#2563EB" listening={false} />}
  </>;
}
