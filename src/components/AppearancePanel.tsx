import { updateObjects } from '../core/doc';
import { isConnector } from '../core/connectors';
import type { ObjectStyle } from '../core/types';
import { useEditor } from '../store/editorStore';
import { Icon } from './Icon';
import { ConnectorFields } from './ConnectorFields';

const colors = ['#212722', '#68736C', '#B0B8B1', '#FFFFFF', '#255E4C', '#E0EEE6', '#3764A0', '#E4EDF7', '#B36034', '#F6E8D8', '#8C4770', '#EEE3E9'];
const dashChoices = [{ name: '实线', value: null }, { name: '点线', value: [1, 4] }, { name: '短划线', value: [8, 5] }];

function ColorField({ name, color, fallback, onChange }: { name: string; color: string | null; fallback: string; onChange: (color: string) => void }) {
  const value = color ?? fallback;
  return <div className="color-field">
    <input className="color-input" type="color" aria-label={name} value={value} onChange={(event) => onChange(event.target.value.toUpperCase())} />
    <input className="hex-input" key={value} aria-label={`${name} HEX`} defaultValue={value.toUpperCase()} maxLength={7}
      onBlur={(event) => {
        const next = event.target.value.trim().toUpperCase();
        if (/^#[\dA-F]{6}$/.test(next)) onChange(next); else event.target.value = value.toUpperCase();
      }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
  </div>;
}


export function AppearancePanel() {
  const doc = useEditor((state) => state.doc);
  const ids = useEditor((state) => state.selection);
  const defaultStyle = useEditor((state) => state.defaultStyle);
  const appearance = useEditor((state) => state.appearance);
  const displayed = ids.length ? doc.objects[ids[0]] : null;
  const style = displayed?.style ?? defaultStyle;
  const single = ids.length === 1;
  const selectedText = displayed?.type === 'text';
  const bitmap = displayed?.type === 'image';
  const canFill = !bitmap && displayed?.type !== 'line' && displayed?.type !== 'arrow' && displayed?.type !== 'freehand';
  const labelTarget = single && displayed
    && (displayed.type === 'rect' || displayed.type === 'ellipse' || displayed.type === 'arrow') ? displayed : null;

  function applyStyle(patch: Partial<ObjectStyle>) {
    const editor = useEditor.getState();
    if (!ids.length) {
      editor.setDefaultStyle(patch);
      return;
    }
    editor.change('更新样式', (doc) => updateObjects(doc, ids, (object) => ({
      ...object, style: { ...object.style, ...patch },
    })));
  }

  return (
    <section className="panel-section appearance-panel">
      <div className="section-heading"><h3>{selectedText ? '文字颜色' : displayed ? '外观' : '新建对象样式'}</h3>
        {displayed && <div className="inline-actions">
          <button className="icon-button" type="button" aria-label="复制样式" title="复制样式（Ctrl+Alt+C）" disabled={!single}
            onClick={useEditor.getState().copyAppearance}><Icon name="copy" size={15} /></button>
          <button className="icon-button" type="button" aria-label="粘贴样式" title="粘贴样式（Ctrl+Alt+V）" disabled={!appearance}
            onClick={useEditor.getState().pasteAppearance}><Icon name="swatch" size={15} /></button>
        </div>}
      </div>
      {canFill && <div className="field-row">
        <label className="check-label"><input type="checkbox" checked={style.fill !== null} onChange={(event) => applyStyle({ fill: event.target.checked ? (selectedText ? '#212722' : '#E0EEE6') : null })} />{selectedText ? '文字' : '填充'}</label>
        <ColorField name={selectedText ? '文字颜色' : '填充颜色'} color={style.fill} fallback="#E0EEE6" onChange={(color) => applyStyle({ fill: color })} />
      </div>}
      {!selectedText && !bitmap && <>
        <div className="field-row">
          <label className="check-label"><input type="checkbox" checked={style.stroke !== null} onChange={(event) => applyStyle({ stroke: event.target.checked ? '#255E4C' : null })} />描边</label>
          <ColorField name="描边颜色" color={style.stroke} fallback="#255E4C" onChange={(color) => applyStyle({ stroke: color })} />
        </div>
        <label className="field-row"><span>线宽</span><input aria-label="线宽" type="number" min="0.5" max="20" step="0.5" value={style.strokeWidth} onChange={(event) => {
          const value = event.target.valueAsNumber; if (value >= 0.5 && value <= 20) applyStyle({ strokeWidth: value });
        }} /></label>
        <label className="field-row"><span>线型</span><select aria-label="线型" value={Math.max(0, dashChoices.findIndex((choice) => JSON.stringify(choice.value) === JSON.stringify(style.dash)))} onChange={(event) => applyStyle({ dash: dashChoices[Number(event.target.value)].value })}>
          {dashChoices.map(({ name }, index) => <option key={name} value={index}>{name}</option>)}
        </select></label>
      </>}
      <label className="field-row"><span>不透明度</span><input aria-label="不透明度" type="number" min="0" max="100" value={Math.round(style.opacity * 100)} onChange={(event) => {
        const value = event.target.valueAsNumber; if (value >= 0 && value <= 100) applyStyle({ opacity: value / 100 });
      }} /></label>
      {!bitmap && <div className="palette" aria-label="预设颜色">{colors.map((color) => <button type="button" key={color} aria-label={`使用颜色 ${color}`} title={color}
        className="swatch" style={{ background: color }} onClick={() => applyStyle(canFill ? { fill: color } : { stroke: color })} />)}</div>}
      {labelTarget && <label className="dialog-field object-label">图形标签<input key={labelTarget.id + (labelTarget.label ?? '')}
        defaultValue={labelTarget.label ?? ''} maxLength={500} placeholder="例如：是"
        onBlur={(event) => {
          const label = event.target.value.trim();
          if (label === (labelTarget.label ?? '')) return;
          useEditor.getState().change('更新标签', (doc) => updateObjects(doc, [labelTarget.id], (object) => ({ ...object, label: label || undefined })));
        }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>}
      {ids.length === 1 && displayed && isConnector(displayed) && <ConnectorFields object={displayed} />}
    </section>
  );
}
