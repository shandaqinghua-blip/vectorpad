import { arrangeBoxes, boundsUnion } from '../core/alignment';
import type { Arrange } from '../core/alignment';
import { isConnector } from '../core/connectors';
import { canGroup, updateObjects } from '../core/doc';
import type { Doc, DrawObject } from '../core/types';
import { useEditor } from '../store/editorStore';
import { drawingBounds } from './drawingMetrics';

const actions: [Arrange, string][] = [
  ['left', '左对齐'], ['center', '水平居中'], ['right', '右对齐'],
  ['top', '顶对齐'], ['middle', '垂直居中'], ['bottom', '底对齐'],
  ['distributeX', '横向等距'], ['distributeY', '纵向等距'],
];

function unitsFor(doc: Doc, ids: string[]) {
  const units = new Map<string, DrawObject[]>();
  for (const id of ids) {
    const object = doc.objects[id];
    if (isConnector(object)) continue;
    const key = object.groupId ? `group:${object.groupId}` : `object:${id}`;
    const unit = units.get(key);
    if (unit) unit.push(object); else units.set(key, [object]);
  }
  return units;
}

export function ArrangePanel() {
  const doc = useEditor((state) => state.doc);
  const ids = useEditor((state) => state.selection);
  if (ids.length < 2) return null;
  const units = unitsFor(doc, ids);
  const groupable = canGroup(doc, ids);
  const grouped = ids.some((id) => doc.objects[id].groupId);

  function apply(action: Arrange, label: string) {
    const { selection, change } = useEditor.getState();
    const bounds = new Map([...units].map(([key, objects]) => [key, boundsUnion(objects.map(drawingBounds))]));
    const positions = arrangeBoxes(bounds, action);
    const offsets = new Map([...positions].flatMap(([key, offset]) => units.get(key)!.map((object) => [object.id, offset] as const)));
    change(label, (previous) => updateObjects(previous, selection, (object) => {
      const offset = offsets.get(object.id);
      if (!offset || (Math.abs(offset.x) < 1e-8 && Math.abs(offset.y) < 1e-8)) return object;
      const { x, y } = object.transform;
      return { ...object, transform: { ...object.transform, x: x + offset.x, y: y + offset.y } };
    }));
  }

  return <section className="panel-section" aria-labelledby="arrange-title">
    <h3 id="arrange-title">排列与编组</h3>
    {units.size > 1 && <div className="arrange-controls">{actions.map(([action, label]) => <button key={action} type="button"
      disabled={units.size < 3 && action.startsWith('distribute')} onClick={() => apply(action, label)}>{label}</button>)}</div>}
    <div className="group-controls">
      <button type="button" title="将同一图层的对象编组（Ctrl+G）" disabled={!groupable} onClick={() => useEditor.getState().group()}>编组</button>
      <button type="button" title="取消编组（Ctrl+Shift+G）" disabled={!grouped} onClick={() => useEditor.getState().group(true)}>取消编组</button>
    </div>
  </section>;
}
