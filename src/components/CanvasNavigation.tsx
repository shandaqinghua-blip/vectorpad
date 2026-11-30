import type { Dispatch, SetStateAction } from 'react';
import { fitCamera, zoomAt } from '../core/geometry';
import type { Camera } from '../core/geometry';
import type { Vec2 } from '../core/types';
import { Icon } from './Icon';

type Size = { width: number; height: number };
type Props = { camera: Camera; size: Size; canvas: Size; coordinates: Vec2 | null; setCamera: Dispatch<SetStateAction<Camera>> };

export function CanvasNavigation({ camera, size, canvas, coordinates, setCamera }: Props) {
  const center = { x: size.width / 2, y: size.height / 2 };
  return <>
    <div className="canvas-controls" aria-label="画布缩放">
      <button aria-label="缩小" onClick={() => setCamera((current) => zoomAt(current, center, current.zoom / 1.25))}>−</button>
      <button className="zoom-label" title="100% 原始大小" onClick={() => setCamera(fitCamera(size, canvas, true))}>{Math.round(camera.zoom * 100)}%</button>
      <button aria-label="放大" onClick={() => setCamera((current) => zoomAt(current, center, current.zoom * 1.25))}>+</button>
      <button className="fit-button" onClick={() => setCamera(fitCamera(size, canvas))}><Icon name="expand" size={15} />适应画布</button>
    </div>
    <span className="coordinates">{coordinates ? `X ${Math.round(coordinates.x)}　Y ${Math.round(coordinates.y)}` : 'X —　Y —'}</span>
  </>;
}
