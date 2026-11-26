import type { ComponentProps, RefObject } from 'react';
import type Konva from 'konva';
import { isConnector, resolveConnector } from '../core/connectors';
import { canSelect } from '../core/doc';
import type { Doc } from '../core/types';
import { Group } from './konva';
import { ObjectNode } from './ObjectNode';

type Props = Pick<ComponentProps<typeof ObjectNode>, 'register' | 'onDragStart' | 'onDragEnd' | 'dragPosition'> & {
  doc: Doc;
  endpoints: Doc['objects'];
  selecting: boolean;
  selection: string[];
  world: RefObject<Konva.Group | null>;
};

export function CanvasObjects({ doc, endpoints, selecting, selection, world, ...dragProps }: Props) {
  const { width, height } = doc.canvas;
  return <Group ref={world} clip={{ x: 0, y: 0, width, height }}>
    {doc.layers.filter((layer) => layer.visible).map((layer) => <Group key={layer.id} opacity={layer.opacity} listening={!layer.locked}>
      {doc.zOrder[layer.id].map((id) => doc.objects[id]).filter((object) => object.visible).map((object) => {
        const connected = isConnector(object);
        return <ObjectNode key={object.id} object={connected ? resolveConnector(object, endpoints) : object}
          highlighted={selecting && connected && selection.includes(object.id)}
          draggable={selecting && !connected && canSelect(doc, object.id)} {...dragProps} />;
      })}
    </Group>)}
  </Group>;
}
