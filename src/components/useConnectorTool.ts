import { useEffect, useRef, useState } from 'react';
import { anchorPoint, anchorSides, canConnect, connectorPath, endpointOf, isConnector, makeConnector, nearestAnchor, routingObstacles } from '../core/connectors';
import { addObjects, canSelect, makeId, updateObjects, visibleObjects } from '../core/doc';
import { editableLayer } from '../core/layers';
import type { ConnectorBinding, ConnectorEnd, Doc, Vec2 } from '../core/types';
import { useEditor } from '../store/editorStore';

export type Endpoint = 'start' | 'end';
type Draft = { mode: 'create'; fixed: ConnectorEnd; layerId: string }
  | { mode: 'edit'; fixed: ConnectorEnd; arrowId: string; endpoint: Endpoint };
export type ConnectorPreview = { origin?: Vec2; path?: Vec2[]; anchors?: Vec2[]; editingId?: string };

const otherEnd = { start: 'end', end: 'start' } as const;
const cachedNodes = new WeakMap<Doc, Parameters<typeof nearestAnchor>[0]>();

function locate(doc: Doc, point: Vec2, zoom: number) {
  let nodes = cachedNodes.get(doc);
  if (!nodes) {
    const visible = new Set(doc.layers.filter((layer) => layer.opacity > 0).map((layer) => layer.id));
    nodes = visibleObjects(doc).filter(canConnect).filter((node) => visible.has(node.layerId) && node.style.opacity > 0).reverse();
    cachedNodes.set(doc, nodes);
  }
  return nearestAnchor(nodes, point, 12 / zoom);
}

export function useConnectorTool(enabled: boolean, documentId: string, zoom: number) {
  const draft = useRef<Draft | undefined>(undefined);
  const pressed = useRef(false);
  const [preview, setPreview] = useState<ConnectorPreview>({});

  function cancel() {
    draft.current = undefined;
    pressed.current = false;
    setPreview({});
  }

  useEffect(cancel, [enabled, documentId]);

  function bindingFor(current: Draft, doc: Doc, hit: ConnectorEnd): ConnectorBinding | undefined {
    if (current.fixed.objectId === hit.objectId) return undefined;
    if (current.mode === 'create') return { start: current.fixed, end: hit, route: 'orthogonal' };
    const arrow = doc.objects[current.arrowId];
    if (arrow && isConnector(arrow)) return { ...arrow.binding, [current.endpoint]: hit };
  }

  function show(point: Vec2, doc: Doc, hit?: ConnectorEnd) {
    const current = draft.current;
    const candidate = hit?.objectId === current?.fixed.objectId ? undefined : hit;
    const origin = current && endpointOf(doc.objects, current.fixed);
    const binding = current && candidate && bindingFor(current, doc, candidate);
    const editingId = current?.mode === 'edit' ? current.arrowId : undefined;
    const object = hit ? doc.objects[hit.objectId] : undefined;
    const path = binding ? connectorPath(doc.objects, binding, binding.route === 'orthogonal' ? routingObstacles(doc.objects, doc.layers) : undefined) : origin
      ? (current.mode === 'edit' && current.endpoint === 'start' ? [point, origin] : [origin, point]) : undefined;
    setPreview({ origin, path, editingId,
      anchors: canConnect(object) ? anchorSides.map((side) => anchorPoint(object, side)) : undefined });
  }

  function down(point: Vec2) {
    const { doc, activeLayerId, setStatus } = useEditor.getState();
    pressed.current = true;
    const hit = locate(doc, point, zoom);
    if (!draft.current && hit) {
      if (!editableLayer(doc, activeLayerId)) { setStatus('请先选择可编辑图层'); return; }
      draft.current = { mode: 'create', fixed: hit, layerId: activeLayerId };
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
    const current = draft.current;
    if (!current) return;
    const { doc, defaultStyle, change, setTool, setStatus } = useEditor.getState();
    const hit = locate(doc, point, zoom);
    const binding = hit && bindingFor(current, doc, hit);
    if (current.mode === 'edit') {
      if (binding) change('重接连接线端点', (previous) => updateObjects(previous, [current.arrowId], (object) => {
        if (!isConnector(object)) return object;
        const before = object.binding[current.endpoint], after = binding[current.endpoint];
        return before.objectId === after.objectId && before.side === after.side ? object : { ...object, binding };
      }));
      if (!binding) setStatus('拖到另一个矩形或椭圆的边缘即可重接');
      cancel();
      return;
    }
    if (!editableLayer(doc, current.layerId) || !endpointOf(doc.objects, current.fixed)) {
      cancel();
      setStatus('请重新选择连线起点');
      return;
    }
    if (!binding) { show(point, doc, hit); return; }

    const arrow = makeConnector(doc.objects, binding, current.layerId, makeId(), defaultStyle);
    change('创建连接线', (previous) => addObjects(previous, [arrow]), [arrow.id]);
    setTool('select');
    cancel();
  }

  function edit(arrowId: string, endpoint: Endpoint) {
    const { doc, setStatus } = useEditor.getState();
    const arrow = doc.objects[arrowId];
    if (!arrow || !isConnector(arrow) || !canSelect(doc, arrowId)) return;
    const active = arrow.binding[endpoint];
    const point = endpointOf(doc.objects, active);
    if (!point) return;
    draft.current = { mode: 'edit', fixed: arrow.binding[otherEnd[endpoint]], arrowId, endpoint };
    pressed.current = true;
    setStatus('拖动端点到新的图形');
    show(point, doc, active);
  }

  function leave() { setPreview(draft.current ? { origin: preview.origin } : {}); }
  function editing() { return draft.current?.mode === 'edit'; }
  return { preview, cancel, down, move, up, leave, edit, editing };
}
