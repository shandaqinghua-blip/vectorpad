import { Fragment } from 'react';
import type Konva from 'konva';
import { updateObjects } from '../core/doc';
import { transformPoint, toPathLocal } from '../core/paths';
import type { PathNode, PathObject, Vec2 } from '../core/types';
import { useEditor } from '../store/editorStore';
import { Circle, Line } from './konva';

type Handle = 'node' | 'incoming' | 'outgoing';

function toggleCurve(object: PathObject, contourIndex: number, index: number) {
  useEditor.getState().change('切换路径节点曲率', (doc) => updateObjects(doc, [object.id], (shape) => {
    if (shape.type !== 'path') return shape;
    const contours = shape.contours.map((contour, c) => c !== contourIndex ? contour : {
      ...contour,
      nodes: contour.nodes.map((node, i) => {
        if (i !== index) return node;
        if (node.incoming || node.outgoing) return { x: node.x, y: node.y };
        const prior = contour.nodes[i - 1] ?? (contour.closed ? contour.nodes.at(-1)! : node);
        const next = contour.nodes[i + 1] ?? (contour.closed ? contour.nodes[0] : node);
        const dx = (next.x - prior.x) / 6, dy = (next.y - prior.y) / 6;
        return { ...node,
          incoming: prior === node ? undefined : { x: node.x - dx, y: node.y - dy },
          outgoing: next === node ? undefined : { x: node.x + dx, y: node.y + dy },
        };
      }),
    });
    return { ...shape, contours };
  }));
}

function move(object: PathObject, contourIndex: number, index: number, handle: Handle, world: Vec2) {
  useEditor.getState().change('编辑路径节点', (doc) => updateObjects(doc, [object.id], (shape) => {
    if (shape.type !== 'path') return shape;
    const at = toPathLocal(world, shape.transform);
    const contours = shape.contours.map((contour, c) => c !== contourIndex ? contour : { ...contour,
      nodes: contour.nodes.map((node, i): PathNode => {
        if (i !== index) return node;
        if (handle !== 'node') return { ...node, [handle]: at };
        const offset = (point?: Vec2) => point && ({ x: point.x + at.x - node.x, y: point.y + at.y - node.y });
        return { ...at, incoming: offset(node.incoming), outgoing: offset(node.outgoing) };
      }),
    });
    return { ...shape, contours };
  }));
}

export function PathHandles({ object, zoom }: { object: PathObject; zoom: number }) {
  function handle(at: Vec2, contour: number, index: number, key: Handle) {
    return <Circle key={key} {...at} radius={(key === 'node' ? 4.5 : 3.5) / zoom} stroke="#2563EB" strokeWidth={1.5 / zoom}
      fill={key === 'node' ? '#FFFFFF' : '#BADCFF'} draggable hitStrokeWidth={8 / zoom}
      onPointerDown={(event) => { event.cancelBubble = true; }}
      onDblClick={(event) => { if (key === 'node') { event.cancelBubble = true; toggleCurve(object, contour, index); } }}
      onDragMove={(event) => { event.cancelBubble = true; }}
      onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) => {
        event.cancelBubble = true;
        move(object, contour, index, key, event.target.position());
      }} />;
  }
  return <>{object.contours.map(({ nodes }, c) => nodes.map((node, i) => {
    const position = transformPoint(node, object.transform);
    const keys = ['incoming', 'outgoing'] as const;
    return <Fragment key={`${c}:${i}`}>
      {keys.map((key) => {
        const point = node[key];
        if (!point) return null;
        const control = transformPoint(point, object.transform);
        return <Fragment key={key}><Line points={[position.x, position.y, control.x, control.y]}
          stroke="#93C5FD" listening={false} strokeWidth={1 / zoom} />{handle(control, c, i, key)}</Fragment>;
      })}
      {handle(position, c, i, 'node')}
    </Fragment>;
  }))}</>;
}
