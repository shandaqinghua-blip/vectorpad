import { useCallback, useRef, useState } from 'react';
import type Konva from 'konva';
import { boundsUnion, snapBounds, snapTargets } from '../core/alignment';
import type { Axis, Guides } from '../core/alignment';
import { visibleObjects } from '../core/doc';
import { isConnector } from '../core/connectors';
import { screenToWorld } from '../core/geometry';
import type { Box, Camera } from '../core/geometry';
import type { Vec2 } from '../core/types';
import { useEditor } from '../store/editorStore';
import { drawingBounds } from './drawingMetrics';

type Targets = ReturnType<typeof snapTargets>;
type Drag = { id: string; box: Box; starts: Map<string, Vec2>; targets: Targets; shift: Vec2 | null };
type Modifiers = { altKey: boolean; shiftKey: boolean };

function targetsFor(excluded: string[]) {
  const { doc } = useEditor.getState();
  const skipped = new Set(excluded);
  const visibleLayers = new Set(doc.layers.filter((layer) => layer.opacity > 0).map((layer) => layer.id));
  const boxes = visibleObjects(doc).filter((object) => !isConnector(object) && !skipped.has(object.id)
    && visibleLayers.has(object.layerId) && object.style.opacity > 0).map(drawingBounds);
  return snapTargets(doc.canvas.width, doc.canvas.height, boxes);
}

export function useCanvasSnapping(camera: Camera, showGrid: boolean, enabled: boolean) {
  const [guides, setGuides] = useState<Guides>({});
  const pointTargets = useRef<Targets | null>(null);
  const drag = useRef<Drag | null>(null);
  const display = useCallback((next: Guides) => setGuides((previous) => next.x === previous.x && next.y === previous.y ? previous : next), []);

  const offsetFor = useCallback((box: Box, targets: Targets, allowed: boolean, axes?: Axis[]) => {
    if (!enabled || !allowed) { display({}); return { x: 0, y: 0 }; }
    const result = snapBounds(box, targets, camera.zoom, showGrid, axes);
    display(result.guides);
    return result.offset;
  }, [enabled, display, camera.zoom, showGrid]);

  function beginPoint(excluded: string[] = []) { pointTargets.current = targetsFor(excluded); }
  function endPoint() { pointTargets.current = null; display({}); }
  function point(at: Vec2, event: Modifiers, axes?: Axis[]) {
    if (!pointTargets.current) return at;
    const offset = offsetFor({ ...at, width: 0, height: 0 }, pointTargets.current, !event.altKey && !event.shiftKey, axes);
    return { x: at.x + offset.x, y: at.y + offset.y };
  }

  const beginDrag = useCallback((id: string, ids: string[], nodes: Map<string, Konva.Group>) => {
    const { doc } = useEditor.getState();
    const starts = new Map(ids.flatMap((item) => {
      const node = nodes.get(item);
      return node ? [[item, node.getAbsolutePosition()] as const] : [];
    }));
    if (!starts.has(id)) return;
    drag.current = { id, starts, box: boundsUnion(ids.map((item) => drawingBounds(doc.objects[item]))), targets: targetsFor(ids), shift: null };
  }, []);

  const dragPosition = useCallback((id: string, position: Vec2, event: Modifiers) => {
    const active = drag.current;
    const start = active?.starts.get(id);
    if (!active || !start) return position;
    if (id === active.id) {
      const dx = position.x - start.x, dy = position.y - start.y;
      const box = { ...active.box, x: active.box.x + dx / camera.zoom, y: active.box.y + dy / camera.zoom };
      const offset = offsetFor(box, active.targets, !event.altKey);
      active.shift = { x: dx + offset.x * camera.zoom, y: dy + offset.y * camera.zoom };
    }
    // 所有选中对象共用同一个位移，吸附或临时按 Alt 时也保持相对位置。
    return active.shift ? { x: start.x + active.shift.x, y: start.y + active.shift.y } : position;
  }, [camera.zoom, offsetFor]);

  const endDrag = useCallback(() => { drag.current = null; display({}); }, [display]);

  function resize(transformer: Konva.Transformer | null, position: Vec2, event: Modifiers) {
    const anchor = transformer?.getActiveAnchor();
    if (!anchor || anchor === 'rotater' || transformer!.nodes().length !== 1 || Math.abs(transformer!.rotation() % 360) > 1e-6) return position;
    const axes: Axis[] | undefined = anchor.startsWith('middle') ? ['x'] : anchor.endsWith('center') ? ['y'] : undefined;
    const at = point(screenToWorld(position, camera), event, axes);
    return { x: camera.x + at.x * camera.zoom, y: camera.y + at.y * camera.zoom };
  }

  return { guides, beginPoint, endPoint, point, beginDrag, endDrag, dragPosition, resize };
}
