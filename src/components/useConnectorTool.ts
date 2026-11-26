import { useEffect, useRef, useState } from 'react';
import { anchorPoint, anchorSides, canConnect, endpointOf, makeConnector, nearestAnchor } from '../core/connectors';
import { addObjects, makeId, visibleObjects } from '../core/doc';
import { editableLayer } from '../core/layers';
import type { ConnectorEnd, Doc, Vec2 } from '../core/types';
import { useEditor } from '../store/editorStore';

type Start = { end: ConnectorEnd; layerId: string };
export type ConnectorPreview = { origin?: Vec2; target?: Vec2; anchors?: Vec2[] };

function locate(doc: Doc, point: Vec2, zoom: number) {
  const visible = new Set(doc.layers.filter((layer) => layer.opacity > 0).map((layer) => layer.id));
  const nodes = visibleObjects(doc).filter(canConnect).filter((node) => visible.has(node.layerId) && node.style.opacity > 0);
  return nearestAnchor(nodes.reverse(), point, 12 / zoom);
}

export function useConnectorTool(enabled: boolean, documentId: string, zoom: number) {
  const start = useRef<Start | undefined>(undefined);
  const pressed = useRef(false);
  const [preview, setPreview] = useState<ConnectorPreview>({});

  function cancel() {
    start.current = undefined;
    pressed.current = false;
    setPreview({});
  }

  useEffect(cancel, [enabled, documentId]);

  function show(point: Vec2, doc: Doc, hit?: ConnectorEnd) {
    const origin = start.current && endpointOf(doc.objects, start.current.end);
    const target = hit && endpointOf(doc.objects, hit);
    const object = hit ? doc.objects[hit.objectId] : undefined;
    setPreview({ origin, target: target ?? (origin ? point : undefined),
      anchors: canConnect(object) ? anchorSides.map((side) => anchorPoint(object, side)) : undefined });
  }

  function down(point: Vec2) {
    const { doc, activeLayerId, setStatus } = useEditor.getState();
    pressed.current = true;
    const hit = locate(doc, point, zoom);
    if (!start.current && hit) {
      if (!editableLayer(doc, activeLayerId)) { setStatus('请先选择可编辑图层'); return; }
      start.current = { end: hit, layerId: activeLayerId };
      setStatus('选择第二个图形完成连线');
    }
    show(point, doc, hit);
  }

  function move(point: Vec2) {
    const { doc } = useEditor.getState();
    show(point, doc, locate(doc, point, zoom));
  }

  function up(point: Vec2) {
    if (!pressed.current) return;
    pressed.current = false;
    const first = start.current;
    if (!first) return;
    const { doc, defaultStyle, change, setTool, setStatus } = useEditor.getState();
    if (!editableLayer(doc, first.layerId) || !endpointOf(doc.objects, first.end)) {
      cancel();
      setStatus('请重新选择连线起点');
      return;
    }
    const end = locate(doc, point, zoom);
    if (!end || first.end.objectId === end.objectId) { show(point, doc, end); return; }

    const arrow = makeConnector(doc.objects, { start: first.end, end }, first.layerId, makeId(), defaultStyle);
    change('创建连接线', (previous) => addObjects(previous, [arrow]), [arrow.id]);
    setTool('select');
    cancel();
  }

  function leave() { setPreview(start.current ? { origin: preview.origin } : {}); }
  return { preview, cancel, down, move, up, leave };
}
