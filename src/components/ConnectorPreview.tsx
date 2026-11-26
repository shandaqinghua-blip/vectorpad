import type { ConnectorPreview as Preview } from './useConnectorTool';
import { Arrow, Circle } from './konva';

export function ConnectorPreview({ preview, zoom }: { preview: Preview; zoom: number }) {
  const { origin, target, anchors } = preview;
  return <>
    {origin && target && <Arrow points={[origin.x, origin.y, target.x, target.y]} fill="#2563EB" stroke="#2563EB"
      strokeWidth={1.5 / zoom} pointerWidth={8 / zoom} pointerLength={8 / zoom} dash={[5 / zoom, 4 / zoom]} listening={false} />}
    {anchors?.map(({ x, y }, index) => <Circle key={index} x={x} y={y} radius={4 / zoom} fill="#FFFFFF" stroke="#2563EB" strokeWidth={1.5 / zoom} listening={false} />)}
    {origin && <Circle {...origin} radius={4 / zoom} fill="#2563EB" listening={false} />}
  </>;
}
