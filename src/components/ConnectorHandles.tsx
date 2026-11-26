import type Konva from 'konva';
import { endpointOf, isConnector } from '../core/connectors';
import { updateObjects } from '../core/doc';
import { useEditor } from '../store/editorStore';
import type { Doc, DrawObject } from '../core/types';
import type { Endpoint } from './useConnectorTool';
import { Circle } from './konva';

const endpoints: Endpoint[] = ['start', 'end'];

export function ConnectorHandles({ object, objects, zoom, onGrab }: {
  object?: DrawObject; objects: Doc['objects']; zoom: number; onGrab: (id: string, endpoint: Endpoint) => void;
}) {
  if (!object || !isConnector(object)) return null;

  function grab(event: Konva.KonvaEventObject<PointerEvent>, endpoint: Endpoint) {
    if (event.evt.button !== 0 || !object) return;
    event.cancelBubble = true;
    event.evt.preventDefault();
    if (event.evt.target instanceof Element) event.evt.target.setPointerCapture?.(event.evt.pointerId);
    onGrab(object.id, endpoint);
  }

  return <>{endpoints.map((endpoint) => {
    const point = endpointOf(objects, object.binding[endpoint]);
    if (!point) return null;
    return <Circle key={endpoint} {...point} radius={5 / zoom} fill="#FFFFFF" stroke="#2563EB" strokeWidth={2 / zoom}
      hitStrokeWidth={8 / zoom} onPointerDown={(event) => grab(event, endpoint)} />;
  })}{object.binding.route === 'orthogonal' && object.binding.waypoints?.map((point, index) =>
    <Circle key={index} {...point} radius={5 / zoom} fill="#2563EB" stroke="#FFFFFF" strokeWidth={1.5 / zoom}
      hitStrokeWidth={10 / zoom} draggable onPointerDown={(event) => { event.cancelBubble = true; }}
      onDragMove={(event) => { event.cancelBubble = true; }}
      onDragEnd={(event) => {
        event.cancelBubble = true;
        const { x, y } = event.target.position();
        useEditor.getState().change('移动连线折点', (doc) => updateObjects(doc, [object.id], (arrow) => {
          if (!isConnector(arrow) || !arrow.binding.waypoints?.[index]) return arrow;
          const waypoints = arrow.binding.waypoints.map((current, i) => i === index ? { x, y } : current);
          return { ...arrow, binding: { ...arrow.binding, waypoints } };
        }));
      }} />)}</>;
}
