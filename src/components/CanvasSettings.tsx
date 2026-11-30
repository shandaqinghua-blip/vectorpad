import { useEditor } from '../store/editorStore';
import { NumberField } from './NumberField';

export function CanvasSettings() {
  const canvas = useEditor((state) => state.doc.canvas);
  const { change } = useEditor.getState();

  function size(key: 'width' | 'height', value: number) {
    if (value < 200 || value > 4000) {
      useEditor.getState().setStatus('画板的宽高范围为 200–4000 px');
      return;
    }
    change('修改画板尺寸', (doc) => ({ ...doc, canvas: { ...doc.canvas, [key]: Math.round(value) } }));
  }

  return <section className="panel-section">
    <h3>画板</h3>
    <div className="metric-grid">
      <NumberField label="宽度" value={canvas.width} unit="px" onCommit={(value) => size('width', value)} />
      <NumberField label="高度" value={canvas.height} unit="px" onCommit={(value) => size('height', value)} />
    </div>
    <div className="field-row">
      <label htmlFor="canvas-background">背景</label>
      <div className="background-field">
        <input id="canvas-background" aria-label="背景颜色" type="color"
          value={canvas.background === 'transparent' ? '#FFFFFF' : canvas.background}
          onChange={(event) => {
            const background = event.target.value.toUpperCase();
            change('修改画板背景', (doc) => ({ ...doc, canvas: { ...doc.canvas, background } }));
          }} />
        <label className="check-label">
          <input type="checkbox" checked={canvas.background === 'transparent'} onChange={(event) => {
            const background = event.target.checked ? 'transparent' : '#FFFFFF';
            change('修改画板背景', (doc) => ({ ...doc, canvas: { ...doc.canvas, background } }));
          }} />透明
        </label>
      </div>
    </div>
  </section>;
}
