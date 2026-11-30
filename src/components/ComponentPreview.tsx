import { useEffect, useState } from 'react';
import { boundsUnion } from '../core/alignment';
import type { Doc } from '../core/types';
import { exportSvg } from '../io/exportSvg';
import { drawingBounds, textSize } from './drawingMetrics';

export function ComponentPreview({ doc }: { doc: Doc }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objects = Object.values(doc.objects);
    const box = boundsUnion(objects.map(drawingBounds));
    const bounds = { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 };
    const { svg } = exportSvg(doc, textSize, true, { bounds, ids: new Set(objects.map(({ id }) => id)) });
    const preview = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [doc]);
  return url ? <img src={url} alt="" width={62} height={54} /> : null;
}
