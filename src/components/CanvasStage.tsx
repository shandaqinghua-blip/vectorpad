import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import { addObjects, canSelect, updateObjects } from '../core/doc';
import { isConnector, resolveConnector, routingObstacles } from '../core/connectors';
import { toggleGroupSelection } from '../core/groups';
import { editableLayer } from '../core/layers';
import { boxBetween, fitCamera, intersects, screenToWorld, zoomAt } from '../core/geometry';
import type { Box, Camera } from '../core/geometry';
import type { PathObject, ShapeVariant, TextObject, Transform, Vec2 } from '../core/types';
import { useEditor } from '../store/editorStore';
import { extendDraft, makeShape, makePath, startDraft } from '../tools/drawTool';
import type { Draft } from '../tools/drawTool';
import { Grid } from './Grid';
import { Circle, Group, Layer, Line, Rect, Stage, Transformer } from './konva';
import { ObjectNode } from './ObjectNode';
import { TextOverlay } from './TextOverlay';
import { AlignmentGuides } from './AlignmentGuides';
import { useCanvasSnapping } from './useCanvasSnapping';
import { CanvasObjects } from './CanvasObjects';
import { ConnectorPreview } from './ConnectorPreview';
import { ConnectorHandles } from './ConnectorHandles';
import { PathHandles } from './PathHandles';
import { drawingBounds } from './drawingMetrics';
import { CanvasNavigation } from './CanvasNavigation';
import { useConnectorTool } from './useConnectorTool';
import { readNodeTransform, useLiveConnections } from './useLiveConnections';

type Gesture = { kind: 'draw'; draft: Draft; layerId: string } | { kind: 'pan'; at: Vec2; camera: Camera }
  | { kind: 'box'; at: Vec2; additive: boolean };
type Pointer = Konva.KonvaEventObject<PointerEvent>;
type TextEdit = { at: Vec2; layerId: string; object?: TextObject };
const rotationSteps = Array.from({ length: 24 }, (_, index) => index * 15);

export function CanvasStage({ showGrid, snapping, variant }: { showGrid: boolean; snapping: boolean; variant?: ShapeVariant }) {
  const doc = useEditor((state) => state.doc);
  const tool = useEditor((state) => state.tool);
  const selection = useEditor((state) => state.selection);
  const focusRequest = useEditor((state) => state.focusRequest);
  const style = useEditor((state) => state.defaultStyle);
  const activeLayerId = useEditor((state) => state.activeLayerId);
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<Konva.Group>(null);
  const transformer = useRef<Konva.Transformer>(null);
  const nodes = useRef(new Map<string, Konva.Group>());
  const gesture = useRef<Gesture | null>(null);
  const dragging = useRef<string | null>(null);
  const space = useRef(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [pen, setPen] = useState<Vec2[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [textEdit, setTextEdit] = useState<TextEdit | null>(null);
  const [coordinates, setCoordinates] = useState<Vec2 | null>(null);
  const [panning, setPanning] = useState(false);
  const snap = useCanvasSnapping(camera, showGrid, snapping);
  const connect = useConnectorTool(tool === 'connector', doc.id, camera.zoom);
  const linked = useLiveConnections(doc, nodes);
  const path = tool === 'nodes' && selection.length === 1 && doc.objects[selection[0]]?.type === 'path' ? doc.objects[selection[0]] as PathObject : null;
  const movable = selection.filter((id) => !isConnector(doc.objects[id]));
  const { width, height, background } = doc.canvas;

  useLayoutEffect(() => {
    const element = viewport.current!;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => { if (tool !== 'pen') setPen([]); }, [tool]);
  useLayoutEffect(() => {
    setCamera(fitCamera(size, { width, height }));
    setTextEdit(null);
  }, [doc.id, size, width, height]);

  useLayoutEffect(() => {
    if (!focusRequest || !size.width || !size.height) return;
    const current = useEditor.getState().doc;
    const source = current.objects[focusRequest.id];
    if (!source || !canSelect(current, source.id)) return;
    const object = isConnector(source) ? resolveConnector(source, current.objects, routingObstacles(current.objects, current.layers)) : source;
    const box = drawingBounds(object);
    setCamera((camera) => {
      const zoom = Math.max(0.1, Math.min(camera.zoom, (size.width - 56) / Math.max(box.width, 1), (size.height - 92) / Math.max(box.height, 1)));
      return { zoom, x: size.width / 2 - (box.x + box.width / 2) * zoom, y: size.height / 2 - (box.y + box.height / 2) * zoom };
    });
  }, [focusRequest, size]);

  useLayoutEffect(() => {
    const selectedNodes = tool === 'select' ? movable.flatMap((id) => nodes.current.get(id) ?? []) : [];
    transformer.current?.nodes(selectedNodes);
    transformer.current?.getLayer()?.batchDraw();
  }, [doc, selection, tool]);

  useLayoutEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable=true], dialog[open]')) return;
      if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); space.current = true; }
      if (event.key === 'Shift') transformer.current?.rotationSnaps(rotationSteps);
      if (event.key === 'Escape') { cancelGesture(); connect.cancel(); }
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key === '0' || event.key === '1') {
        event.preventDefault(); setCamera(fitCamera(size, { width, height }, event.key === '1'));
      } else if (event.key === '=' || event.key === '+' || event.key === '-') {
        event.preventDefault(); setCamera((current) => zoomAt(current, { x: size.width / 2, y: size.height / 2 }, current.zoom * (event.key === '-' ? 0.8 : 1.25)));
      }
    }
    function keyUp(event: KeyboardEvent) {
      if (event.code === 'Space') space.current = false;
      if (event.key === 'Shift') transformer.current?.rotationSnaps([]);
    }
    function blur() { space.current = false; transformer.current?.rotationSnaps([]); cancelGesture(); connect.cancel(); }
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
    };
  }, [size, width, height]);

  const register = useCallback((id: string, node: Konva.Group | null) => {
    if (node) nodes.current.set(id, node); else nodes.current.delete(id);
  }, []);

  function cancelGesture() {
    if (gesture.current?.kind === 'draw') snap.endPoint();
    gesture.current = null;
    setDraft(null); setBox(null); setPanning(false);
  }

  function objectAt(event: Pointer | Konva.KonvaEventObject<MouseEvent>) {
    return event.target.findAncestor('.drawing-object', true)?.getAttr('objectId') as string | undefined;
  }

  function finishPen(closed: boolean) {
    const state = useEditor.getState();
    if (pen.length >= (closed ? 3 : 2) && editableLayer(state.doc, activeLayerId)) {
      const object = makePath([{ nodes: pen, closed }], activeLayerId, closed ? style : { ...style, fill: null });
      state.change('绘制路径', (doc) => addObjects(doc, [object]), [object.id]);
      state.setTool('nodes');
    }
    setPen([]);
  }

  useLayoutEffect(() => {
    if (tool !== 'pen') return;
    function key(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, dialog, [contenteditable=true]')) return;
      if (event.key === 'Escape') setPen([]);
      if (event.key === 'Enter' && pen.length) { event.preventDefault(); finishPen(false); }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [tool, pen, activeLayerId, style]);

  function onDown(event: Pointer) {
    if (event.evt.button !== 0 && event.evt.button !== 1) return;
    const at = event.target.getStage()?.getPointerPosition();
    if (!at) return;
    const point = screenToWorld(at, camera);
    if (event.evt.button === 1 || tool === 'hand' || space.current) {
      event.evt.preventDefault();
      event.target.findAncestor('.drawing-object', true)?.stopDrag();
      gesture.current = { kind: 'pan', at, camera };
      setPanning(true);
    } else if (tool === 'select' || tool === 'nodes') {
      if (event.target.findAncestor('Transformer', true)) return;
      const id = objectAt(event);
      if (id && canSelect(doc, id)) {
        const selected = event.evt.shiftKey
          ? toggleGroupSelection(doc, selection, id)
          : selection.includes(id) ? selection : [id];
        useEditor.getState().setSelection(selected);
        return;
      }
      if (!event.evt.shiftKey) useEditor.getState().setSelection([]);
      gesture.current = { kind: 'box', at: point, additive: event.evt.shiftKey };
    } else if (point.x >= 0 && point.y >= 0 && point.x <= width && point.y <= height) {
      if (tool === 'pen') {
        if (!editableLayer(doc, activeLayerId)) { useEditor.getState().setStatus('请先选择可编辑图层'); return; }
        const first = pen[0], last = pen.at(-1);
        if (first && pen.length > 2 && Math.hypot(first.x - point.x, first.y - point.y) * camera.zoom < 10) finishPen(true);
        else if (pen.length < 300 && (!last || Math.hypot(last.x - point.x, last.y - point.y) * camera.zoom > 3)) setPen([...pen, point]);
        return;
      }
      if (tool === 'text') {
        // 阻止画板的默认聚焦抢走刚打开的输入框焦点。
        event.evt.preventDefault();
        const id = objectAt(event);
        const object = id && canSelect(doc, id) ? doc.objects[id] : undefined;
        if (object?.type === 'text') setTextEdit({ at: object.transform, layerId: object.layerId, object });
        else if (editableLayer(doc, activeLayerId)) setTextEdit({ at: point, layerId: activeLayerId });
        else useEditor.getState().setStatus('请先选择可编辑图层');
        return;
      }
      if (tool === 'connector') connect.down(point);
      else {
        if (!editableLayer(doc, activeLayerId)) { useEditor.getState().setStatus('请先选择可编辑图层'); return; }
        snap.beginPoint();
        const start = tool === 'freehand' ? point : snap.point(point, event.evt);
        gesture.current = { kind: 'draw', draft: startDraft(tool, start, tool === 'rect' ? variant : undefined), layerId: activeLayerId };
      }
    }
    if ((gesture.current || tool === 'connector') && event.evt.target instanceof Element) {
      event.evt.target.setPointerCapture?.(event.evt.pointerId);
    }
  }

  function onMove(event: Pointer) {
    const at = event.target.getStage()?.getPointerPosition();
    if (!at) return;
    const point = screenToWorld(at, camera);
    setCoordinates(point);
    const current = gesture.current;
    if (current?.kind === 'pan') {
      setCamera({ ...current.camera, x: current.camera.x + at.x - current.at.x, y: current.camera.y + at.y - current.at.y });
    } else if (current?.kind === 'draw') {
      const end = current.draft.tool === 'freehand' ? point : snap.point(point, event.evt);
      current.draft = extendDraft(current.draft, end, event.evt.shiftKey);
      setDraft(current.draft);
    } else if (current?.kind === 'box') {
      setBox(boxBetween(current.at, point));
    } else if (tool === 'connector' || connect.editing()) connect.move(point);
  }

  function onUp(event: Pointer) {
    const current = gesture.current;
    const at = event.target.getStage()?.getPointerPosition();
    if (!current && at && (tool === 'connector' || connect.editing())) connect.up(screenToWorld(at, camera));
    if (current && at) {
      const point = screenToWorld(at, camera);
      const state = useEditor.getState();
      if (current.kind === 'draw' && editableLayer(state.doc, current.layerId)) {
        const end = current.draft.tool === 'freehand' ? point : snap.point(point, event.evt);
        const object = makeShape(extendDraft(current.draft, end, event.evt.shiftKey), current.layerId, style);
        if (object) state.change(`绘制${object.name}`, (previous) => addObjects(previous, [object]), []);
      } else if (current.kind === 'box' && Math.hypot(point.x - current.at.x, point.y - current.at.y) * camera.zoom > 4) {
        const area = boxBetween(current.at, point);
        const hits = [...nodes.current].filter(([id, node]) => canSelect(doc, id) && intersects(area, node.getClientRect({ relativeTo: world.current ?? undefined }))).map(([id]) => id);
        state.setSelection(current.additive ? [...state.selection, ...hits] : hits);
      }
    }
    cancelGesture();
  }

  const commitTransform = useCallback((ids: string[], label: string) => {
    const saved = new Map<string, Transform>();
    for (const id of ids) {
      const node = nodes.current.get(id);
      if (node) saved.set(id, readNodeTransform(node));
    }
    useEditor.getState().change(label, (previous) => updateObjects(previous, [...saved.keys()], (object) => {
      const transform = saved.get(object.id)!;
      return !isConnector(object) && (Object.keys(transform) as (keyof Transform)[]).some((key) => Math.abs(transform[key] - object.transform[key]) > 1e-8)
        ? { ...object, transform } : object;
    }));
  }, []);

  const dragStart = useCallback((id: string) => {
    if (space.current || gesture.current?.kind === 'pan') { nodes.current.get(id)?.stopDrag(); return; }
    if (dragging.current !== null) return;
    dragging.current = id;
    const state = useEditor.getState();
    if (!state.selection.includes(id)) state.setSelection([id]);
    snap.beginDrag(id, useEditor.getState().selection.filter((item) => !isConnector(state.doc.objects[item])), nodes.current);
  }, [snap.beginDrag]);

  const dragEnd = useCallback((id: string) => {
    if (dragging.current !== id) return;
    const ids = useEditor.getState().selection;
    dragging.current = null;
    snap.endDrag();
    commitTransform(ids, '移动对象');
    linked.clear();
  }, [commitTransform, snap.endDrag, linked.clear]);

  const pendingShape = draft && makeShape(draft, activeLayerId, style, 'preview');
  const worldProps = { x: camera.x, y: camera.y, scaleX: camera.zoom, scaleY: camera.zoom };
  const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

  return <section className="work-area" aria-label="画板区域">
    <div className={`viewport cursor-${panning ? 'panning' : tool}`} ref={viewport} data-testid="viewport">
      <Stage width={size.width} height={size.height} onPointerDown={onDown} onPointerMove={onMove}
        onPointerUp={onUp} onPointerCancel={() => { cancelGesture(); connect.cancel(); }}
        onPointerLeave={() => { if (tool === 'connector') connect.leave(); }} onDblClick={(event) => {
          const id = objectAt(event);
          if (!id || !canSelect(doc, id)) return;
          const object = doc.objects[id];
          if (object.type === 'text' && (tool === 'select' || tool === 'text')) setTextEdit({ at: object.transform, layerId: object.layerId, object });
        }} onWheel={(event) => {
          const at = event.target.getStage()?.getPointerPosition();
          if (!at || textEdit) return;
          event.evt.preventDefault();
          setCamera((current) => zoomAt(current, at, current.zoom * (event.evt.deltaY > 0 ? 0.9 : 1.1)));
        }}>
        <Layer listening={false}>
          <Group {...worldProps}>
            <Rect width={width} height={height} fill={background === 'transparent' ? '#FFFFFF' : background} stroke="#CCD0CC" strokeWidth={1 / camera.zoom} shadowColor="#273731" shadowOpacity={0.18} shadowBlur={16 / camera.zoom} shadowOffsetY={5 / camera.zoom} />
            {showGrid && <Grid width={width} height={height} zoom={camera.zoom} />}
          </Group>
        </Layer>
        <Layer onDragMove={linked.capture}>
          <Group {...worldProps}>
            <CanvasObjects doc={doc} endpoints={linked.endpoints} selecting={tool === 'select'} selection={selection} world={world} editingConnector={connect.preview.editingId}
              register={register} onDragStart={dragStart} onDragEnd={dragEnd} dragPosition={snap.dragPosition} />
            <Transformer ref={transformer} onTransformStart={() => snap.beginPoint(selection)} onTransform={linked.capture}
              onTransformEnd={() => { snap.endPoint(); commitTransform(movable, '变换对象'); linked.clear(); }}
              anchorDragBoundFunc={(_, position, event) => snap.resize(transformer.current, position, event)}
              keepRatio={movable.length > 1} enabledAnchors={movable.length > 1 ? corners : [...corners, 'top-center', 'middle-left', 'middle-right', 'bottom-center']}
              flipEnabled={false} anchorSize={8} rotateAnchorOffset={24} rotationSnapTolerance={7.51}
              anchorStyleFunc={(anchor) => anchor.cornerRadius(anchor.hasName('rotater') ? 4 : 0)}
              borderStroke="#24634E" anchorStroke="#24634E" anchorFill="#FFFFFF" borderStrokeWidth={1}
              boundBoxFunc={(oldBox, newBox) => newBox.width < 3 || newBox.height < 3 ? oldBox : newBox}
            />
            {path && <PathHandles object={path} zoom={camera.zoom} />}
            {tool === 'select' && selection.length === 1 && !connect.preview.editingId && <ConnectorHandles
              object={doc.objects[selection[0]]} objects={linked.endpoints} zoom={camera.zoom} onGrab={connect.edit} />}
          </Group>
        </Layer>
        <Layer listening={false}>
          <Group {...worldProps} clip={{ x: 0, y: 0, width, height }}>
            {tool === 'pen' && pen.length > 0 && <>
              <Line points={[...pen, ...(coordinates ? [coordinates] : [])].flatMap(({ x, y }) => [x, y])}
                stroke="#24634E" strokeWidth={1.5 / camera.zoom} />
              {pen.map((point, index) => <Circle key={index} {...point} radius={(index === 0 ? 5 : 3) / camera.zoom}
                fill="#FFFFFF" stroke="#24634E" strokeWidth={1.5 / camera.zoom} />)}
            </>}
            {pendingShape && <ObjectNode object={pendingShape} preview />}
            {box && <Rect {...box} fill="#24634E22" stroke="#24634E" strokeWidth={1 / camera.zoom} />}
            <AlignmentGuides guides={snap.guides} width={width} height={height} zoom={camera.zoom} />
            {(tool === 'connector' || connect.preview.editingId) && <ConnectorPreview preview={connect.preview} zoom={camera.zoom} />}
          </Group>
        </Layer>
      </Stage>
      {textEdit && <TextOverlay edit={textEdit} camera={camera} view={size} onClose={() => setTextEdit(null)} />}
    </div>
    <CanvasNavigation camera={camera} size={size} canvas={doc.canvas} coordinates={coordinates} setCamera={setCamera} />
  </section>;
}
