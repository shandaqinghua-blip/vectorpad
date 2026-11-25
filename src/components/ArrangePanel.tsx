import { arrangeBoxes } from '../core/alignment';
import type { Arrange } from '../core/alignment';
import { updateObjects } from '../core/doc';
import { useEditor } from '../store/editorStore';
import { drawingBounds } from './drawingMetrics';

const actions: [Arrange, string][] = [
  ['left', '左对齐'], ['center', '水平居中'], ['right', '右对齐'],
  ['top', '顶对齐'], ['middle', '垂直居中'], ['bottom', '底对齐'],
  ['distributeX', '横向等距'], ['distributeY', '纵向等距'],
];

export function ArrangePanel() {
  const count = useEditor((state) => state.selection.length);
  if (count < 2) return null;

  function apply(action: Arrange, label: string) {
    const { doc, selection, change } = useEditor.getState();
    const offsets = arrangeBoxes(new Map(selection.map((id) => [id, drawingBounds(doc.objects[id])])), action);
    change(label, (previous) => updateObjects(previous, selection, (object) => {
      const offset = offsets.get(object.id);
      if (!offset || (Math.abs(offset.x) < 1e-8 && Math.abs(offset.y) < 1e-8)) return object;
      const { x, y } = object.transform;
      return { ...object, transform: { ...object.transform, x: x + offset.x, y: y + offset.y } };
    }));
  }

  return <section className="panel-section" aria-labelledby="arrange-title">
    <h3 id="arrange-title">对齐与分布</h3>
    <div className="arrange-controls">{actions.map(([action, label]) => <button key={action} type="button"
      disabled={count < 3 && action.startsWith('distribute')} onClick={() => apply(action, label)}>{label}</button>)}</div>
  </section>;
}
