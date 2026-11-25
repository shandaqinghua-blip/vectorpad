import type { Guides } from '../core/alignment';
import { Line } from './konva';

export function AlignmentGuides({ guides, width, height, zoom }: { guides: Guides; width: number; height: number; zoom: number }) {
  const appearance = { stroke: '#EF4444', strokeWidth: 1 / zoom, dash: [5 / zoom, 4 / zoom], listening: false };
  return <>
    {guides.x !== undefined && <Line {...appearance} points={[guides.x, 0, guides.x, height]} />}
    {guides.y !== undefined && <Line {...appearance} points={[0, guides.y, width, guides.y]} />}
  </>;
}
