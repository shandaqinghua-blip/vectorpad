import { memo } from 'react';
import type Konva from 'konva';
import { arrowHeadSize } from '../core/connectors';
import type { DrawObject, Vec2 } from '../core/types';
import { nodePlacement } from './drawingMetrics';
import { Arrow, Ellipse, Group, Line, Rect, Text } from './konva';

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

// 相机平移和鼠标坐标变化时复用未修改图元，避免每一帧重建全部节点。
export const ObjectNode = memo(function ObjectNode({ object, draggable, preview, highlighted, register, onDragStart, onDragEnd, dragPosition }: Props) {
  const { id, style } = object;
  const paint = {
    fill: style.fill ?? undefined, stroke: style.stroke ?? undefined, strokeWidth: style.strokeWidth,
    dash: style.dash ?? undefined, lineCap: 'round' as const, lineJoin: 'round' as const, perfectDrawEnabled: false,
  };
  let shape;
  switch (object.type) {
    case 'rect': shape = <Rect {...paint} width={object.w} height={object.h} cornerRadius={object.cornerRadius} />; break;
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

  return <Group
    {...nodePlacement(object)} name="drawing-object" objectId={id} opacity={style.opacity * (preview ? 0.65 : 1)}
    listening={!preview && !object.locked} draggable={draggable}
    dragBoundFunc={dragPosition ? (position, event) => dragPosition(id, position, event) : undefined}
    ref={(node) => { register?.(id, node); }}
    onDragStart={() => onDragStart?.(id)} onDragEnd={() => onDragEnd?.(id)}
  >{shape}</Group>;
});
