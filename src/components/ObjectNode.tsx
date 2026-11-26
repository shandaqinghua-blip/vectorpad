import { memo, useEffect, useState } from 'react';
import type Konva from 'konva';
import { pathData, shapeOutline } from '../core/paths';
import { objectLabel } from '../core/labels';
import { arrowHeadSize } from '../core/connectors';
import type { DrawObject, ImageObject, Vec2 } from '../core/types';
import { nodePlacement } from './drawingMetrics';
import { Arrow, Ellipse, Group, Image as CanvasImage, Line, Path, Rect, Text } from './konva';

type Props = {
  object: DrawObject;
  draggable?: boolean;
  preview?: boolean;
  highlighted?: boolean;
  register?: (id: string, node: Konva.Group | null) => void;
  onDragStart?: (id: string) => void;
  onDragEnd?: (id: string) => void;
  dragPosition?: (id: string, position: Vec2, event: MouseEvent | TouchEvent) => Vec2;
};

function Bitmap({ object }: { object: ImageObject }) {
  const [loaded, setLoaded] = useState<HTMLImageElement>();
  useEffect(() => {
    let active = true;
    const image = new Image();
    image.src = object.src;
    void image.decode().then(() => { if (active) setLoaded(image); }).catch(() => {});
    return () => { active = false; };
  }, [object.src]);
  return loaded ? <CanvasImage image={loaded} width={object.w} height={object.h} /> :
    <Rect width={object.w} height={object.h} stroke="#CBD5E1" dash={[4, 4]} />;
}

// 相机平移和鼠标坐标变化时复用未修改图元，避免每一帧重建全部节点。
export const ObjectNode = memo(function ObjectNode({ object, draggable, preview, highlighted, register, onDragStart, onDragEnd, dragPosition }: Props) {
  const { id, style } = object;
  const paint = {
    fill: style.fill ?? undefined, stroke: style.stroke ?? undefined, strokeWidth: style.strokeWidth,
    dash: style.dash ?? undefined, lineCap: 'round' as const, lineJoin: 'round' as const, perfectDrawEnabled: false,
  };
  let shape;
  switch (object.type) {
    case 'rect': {
      const { w, h, variant } = object;
      shape = variant === 'diamond' || variant === 'parallelogram' ?
        <Line {...paint} points={shapeOutline(variant, w, h)} closed /> :
        <><Rect {...paint} width={w} height={h} cornerRadius={variant === 'terminator' ? h / 2 : object.cornerRadius} />
          {variant === 'swimlane' && <Line {...paint} points={[0, Math.min(36, h / 3), w, Math.min(36, h / 3)]} fill={undefined} />}</>;
      break;
    }
    case 'path': shape = <Path {...paint} data={pathData(object.contours)} fillRule={object.fillRule ?? 'evenodd'} hitStrokeWidth={Math.max(10, style.strokeWidth)} />; break;
    case 'image': shape = <Bitmap object={object} />; break;
    case 'ellipse': shape = <Ellipse {...paint} radiusX={object.rx} radiusY={object.ry} />; break;
    case 'arrow': {
      const head = arrowHeadSize(object);
      shape = <>
        {highlighted && <Line points={object.points} stroke="#93C5FD" strokeWidth={Math.max(6, style.strokeWidth + 4)} lineCap="round" listening={false} />}
        <Arrow {...paint} points={object.points} pointerWidth={head} pointerLength={head} fill={style.stroke ?? undefined} hitStrokeWidth={Math.max(12, style.strokeWidth)} />
      </>;
      break;
    }
    case 'line': shape = <Line {...paint} points={object.points} hitStrokeWidth={Math.max(12, style.strokeWidth)} />; break;
    case 'freehand': shape = <Line {...paint} points={object.points} tension={object.tension} hitStrokeWidth={Math.max(12, style.strokeWidth)} />; break;
    case 'text': shape = <Text {...paint} text={object.text} fontFamily={object.fontFamily} fontSize={object.fontSize} fontStyle={String(object.fontWeight)} align={object.align} lineHeight={object.lineHeight} />; break;
  }

  const label = objectLabel(object);
  return <Group
    {...nodePlacement(object)} name="drawing-object" objectId={id} opacity={style.opacity * (preview ? 0.65 : 1)}
    listening={!preview && !object.locked} draggable={draggable}
    dragBoundFunc={dragPosition ? (position, event) => dragPosition(id, position, event) : undefined}
    ref={(node) => { register?.(id, node); }}
    onDragStart={() => onDragStart?.(id)} onDragEnd={() => onDragEnd?.(id)}
  >{shape}{label && <Group listening={false}>
    {label.backdrop && <Rect x={label.x} y={label.y} width={label.width} height={label.height} fill="#FFFFFF" cornerRadius={4} />}
    <Text {...label.bounds} text={label.text} fontSize={label.fontSize} fontFamily="system-ui" fill="#172545"
      verticalAlign="middle" align="center" wrap="none" ellipsis />
  </Group>}</Group>;
});
