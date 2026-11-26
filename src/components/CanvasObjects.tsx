import { useMemo } from 'react';
import type { ComponentProps, RefObject } from 'react';
import type Konva from 'konva';
import { isConnector, resolveConnector, routingObstacles } from '../core/connectors';
import { canSelect } from '../core/doc';
import type { Doc } from '../core/types';
import { Group } from './konva';
import { ObjectNode } from './ObjectNode';

type Props = Pick<ComponentProps<typeof ObjectNode>, 'register' | 'onDragStart' | 'onDragEnd' | 'dragPosition'> & {
  doc: Doc;
  endpoints: Doc['objects'];
  selecting: boolean;
  selection: string[];
  editingConnector?: string;
  world: RefObject<Konva.Group | null>;
};

export function CanvasObjects({ doc, endpoints, selecting, selection, editingConnector, world, ...dragProps }: Props) {
  const { width, height } = doc.canvas;
  // 指针移动和选择变化时复用路径，节点或文档几何变化时才重新算线。
  const connections = useMemo(() => {
    const arrows = Object.values(doc.objects).filter(isConnector);
    const obstacles = arrows.some(({ binding }) => binding.route === 'orthogonal') ? routingObstacles(endpoints, doc.layers) : undefined;
    return new Map(arrows.map((object) => [object.id, resolveConnector(object, endpoints, obstacles)]));
  }, [doc.objects, doc.layers, endpoints]);
  return <Group ref={world} clip={{ x: 0, y: 0, width, height }}>
    {doc.layers.filter((layer) => layer.visible).map((layer) => <Group key={layer.id} opacity={layer.opacity} listening={!layer.locked}>
      {doc.zOrder[layer.id].filter((id) => id !== editingConnector).map((id) => doc.objects[id]).filter((object) => object.visible).map((object) => {
        const connection = connections.get(object.id);
        return <ObjectNode key={object.id} object={connection ?? object}
          highlighted={selecting && !!connection && selection.includes(object.id)}
          draggable={selecting && !connection && canSelect(doc, object.id)} {...dragProps} />;
      })}
    </Group>)}
  </Group>;
}
