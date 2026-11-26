import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type Konva from 'konva';
import { canConnect, isConnector } from '../core/connectors';
import type { Doc, Transform } from '../core/types';
import { useEditor } from '../store/editorStore';

export function readNodeTransform(node: Konva.Group): Transform {
  return { x: node.x() - node.offsetX() * node.scaleX(), y: node.y() - node.offsetY() * node.scaleY(),
    rotation: node.rotation(), scaleX: node.scaleX(), scaleY: node.scaleY() };
}

export function useLiveConnections(doc: Doc, nodes: RefObject<Map<string, Konva.Group>>) {
  const [overrides, setOverrides] = useState<Map<string, Transform> | null>(null);
  const frame = useRef<number | null>(null);
  const connectedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const object of Object.values(doc.objects)) {
      if (!isConnector(object)) continue;
      ids.add(object.binding.start.objectId);
      ids.add(object.binding.end.objectId);
    }
    if (Object.values(doc.objects).some((item) => isConnector(item) && item.binding.route === 'orthogonal')) {
      for (const object of Object.values(doc.objects)) if (canConnect(object)) ids.add(object.id);
    }
    return ids;
  }, [doc.objects]);

  const capture = useCallback(() => {
    if (frame.current !== null || !connectedIds.size) return;
    const ids = useEditor.getState().selection.filter((id) => connectedIds.has(id));
    if (!ids.length) return;
    // 在 Konva 更新本帧所有选中节点后读取位置，一次刷新所有关联箭头。
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const next = new Map<string, Transform>();
      for (const id of ids) {
        const node = nodes.current.get(id);
        if (node) next.set(id, readNodeTransform(node));
      }
      setOverrides(next);
    });
  }, [connectedIds, nodes]);

  const clear = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setOverrides(null);
  }, []);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  const endpoints = useMemo(() => {
    if (!overrides?.size) return doc.objects;
    const objects = { ...doc.objects };
    for (const [id, transform] of overrides) {
      const object = objects[id];
      if (canConnect(object)) objects[id] = { ...object, transform };
    }
    return objects;
  }, [doc.objects, overrides]);

  return { endpoints, capture, clear };
}
