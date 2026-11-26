import { layoutDiagram } from '../core/autoLayout';
import { isConnector } from '../core/connectors';
import { useEditor } from '../store/editorStore';

export function LayoutActions() {
  const doc = useEditor((state) => state.doc);
  const selected = useEditor((state) => state.selection);
  if (!Object.values(doc.objects).some(isConnector)) return null;
  function apply(direction: 'vertical' | 'horizontal') {
    const { change, setStatus } = useEditor.getState();
    const next = layoutDiagram(doc, selected, direction);
    if (next === doc) { setStatus('请至少选中两个节点，或清空选择后布局整页'); return; }
    change('自动布局', () => next);
  }
  return <section className="panel-section">
    <h3>自动布局</h3>
    <div className="object-actions"><button onClick={() => apply('vertical')}>从上到下</button>
      <button onClick={() => apply('horizontal')}>从左到右</button></div>
  </section>;
}
