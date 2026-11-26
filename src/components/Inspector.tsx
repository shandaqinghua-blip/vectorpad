import { canSelect, updateObjects, reorderObjects } from '../core/doc';
import { isConnector } from '../core/connectors';
import { toggleGroupSelection } from '../core/groups';
import { FONT_FAMILIES } from '../core/types';
import type { ObjectStyle, TextFormat } from '../core/types';
import { useEditor } from '../store/editorStore';
import { Icon } from './Icon';
import { LayerPanel } from './LayerPanel';
import { ArrangePanel } from './ArrangePanel';
import { ConnectorFields } from './ConnectorFields';
import { LayoutActions } from './LayoutActions';
import { PathActions } from './PathActions';

const colors = ['#172545', '#111827', '#64748B', '#FFFFFF', '#2563EB', '#DBEAFE', '#0E7490', '#10B981', '#F59E0B', '#EF4444', '#C026D3', '#7C3AED'];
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

export function Inspector() {
  const doc = useEditor((state) => state.doc);
  const ids = useEditor((state) => state.selection);
  const defaultStyle = useEditor((state) => state.defaultStyle);
  const displayed = ids.length ? doc.objects[ids[0]] : null;
  const style = displayed?.style ?? defaultStyle;
  const selectedText = displayed?.type === 'text' ? displayed : null;
  const labelTarget = ids.length === 1 && displayed && (displayed.type === 'rect' || displayed.type === 'ellipse' || displayed.type === 'arrow') ? displayed : null;
  const canFill = displayed?.type !== 'line' && displayed?.type !== 'arrow' && displayed?.type !== 'freehand';

  function applyStyle(patch: Partial<ObjectStyle>) {
    const editor = useEditor.getState();
    if (ids.length) editor.change('更新样式', (previous) => updateObjects(previous, ids, (object) => ({ ...object, style: { ...object.style, ...patch } })));
    else editor.setDefaultStyle(patch);
  }

  function applyText(patch: Partial<TextFormat>) {
    useEditor.getState().change('更新文字格式', (previous) => updateObjects(previous, ids, (object) => object.type === 'text' ? { ...object, ...patch } : object));
  }

  return <aside className="inspector" aria-label="属性面板">
    <div className="inspector-header"><h2>属性</h2><span>{ids.length ? `${ids.length} 个选中` : '新建样式'}</span></div>
    <section className="panel-section">
      <h3>{selectedText ? '文字颜色' : '外观'}</h3>
      {canFill && <div className="field-row">
        <label className="check-label"><input type="checkbox" checked={style.fill !== null} onChange={(event) => applyStyle({ fill: event.target.checked ? (selectedText ? '#172545' : '#DBEAFE') : null })} />{selectedText ? '文字' : '填充'}</label>
        <ColorField name={selectedText ? '文字颜色' : '填充颜色'} color={style.fill} fallback="#DBEAFE" onChange={(color) => applyStyle({ fill: color })} />
      </div>}
      {!selectedText && <>
        <div className="field-row">
          <label className="check-label"><input type="checkbox" checked={style.stroke !== null} onChange={(event) => applyStyle({ stroke: event.target.checked ? '#2563EB' : null })} />描边</label>
          <ColorField name="描边颜色" color={style.stroke} fallback="#2563EB" onChange={(color) => applyStyle({ stroke: color })} />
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
      <div className="palette" aria-label="预设颜色">{colors.map((color) => <button type="button" key={color} aria-label={`使用颜色 ${color}`} title={color}
        className="swatch" style={{ background: color }} onClick={() => applyStyle(canFill ? { fill: color } : { stroke: color })} />)}</div>
      {labelTarget && <label className="dialog-field">图形标签<input key={labelTarget.id + (labelTarget.label ?? '')}
        defaultValue={labelTarget.label ?? ''} maxLength={500} placeholder="例如：是"
        onBlur={(event) => {
          const label = event.target.value.trim();
          if (label === (labelTarget.label ?? '')) return;
          useEditor.getState().change('更新标签', (doc) => updateObjects(doc, [labelTarget.id], (object) => ({ ...object, label: label || undefined })));
        }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>}
      {ids.length === 1 && displayed && isConnector(displayed) && <ConnectorFields object={displayed} />}
    </section>
    {selectedText && <section className="panel-section">
      <h3>排版</h3>
      <label className="field-row"><span>字体</span><select aria-label="字体" value={selectedText.fontFamily} onChange={(event) => applyText({ fontFamily: event.target.value })}>
        {!FONT_FAMILIES.some(([family]) => family === selectedText.fontFamily) && <option>{selectedText.fontFamily}</option>}
        {FONT_FAMILIES.map(([family, name]) => <option key={family} value={family}>{name}</option>)}
      </select></label>
      <label className="field-row"><span>字号</span><input type="number" min="6" max="200" value={selectedText.fontSize} onChange={(event) => {
        const value = event.target.valueAsNumber; if (value >= 6 && value <= 200) applyText({ fontSize: value });
      }} /></label>
      <label className="field-row"><span>字重</span><select aria-label="字重" value={selectedText.fontWeight} onChange={(event) => applyText({ fontWeight: Number(event.target.value) as TextFormat['fontWeight'] })}>
        <option value="400">常规</option><option value="600">半粗</option><option value="700">粗体</option>
      </select></label>
      <label className="field-row"><span>对齐</span><select aria-label="对齐" value={selectedText.align} onChange={(event) => applyText({ align: event.target.value as TextFormat['align'] })}>
        <option value="left">左对齐</option><option value="center">居中</option><option value="right">右对齐</option>
      </select></label>
      <label className="field-row"><span>行高</span><input type="number" min="1" max="2" step="0.1" value={selectedText.lineHeight} onChange={(event) => {
        const value = event.target.valueAsNumber; if (value >= 1 && value <= 2) applyText({ lineHeight: value });
      }} /></label>
    </section>}
    <ArrangePanel />
    <LayoutActions />
    <PathActions />
    <LayerPanel />
    <section className="panel-section object-panel">
      <div className="section-heading"><h3>对象</h3><span>{Object.keys(doc.objects).length}</span></div>
      {Object.keys(doc.objects).length === 0 && <p className="muted">画布还没有对象</p>}
      <div className="object-list">
        {[...doc.layers].reverse().flatMap((layer) => [...doc.zOrder[layer.id]].reverse()).map((id) => {
          const object = doc.objects[id];
          return <button key={id} aria-pressed={ids.includes(id)} disabled={!canSelect(doc, id)} className="object-row" onClick={(event) => {
            const editor = useEditor.getState();
            editor.setTool('select');
            editor.setSelection(event.shiftKey ? toggleGroupSelection(doc, ids, id) : [id]);
          }}><Icon name={isConnector(object) ? 'connector' : object.type} size={15} /><span>{object.type === 'text' ? object.text.split('\n')[0] || '文字' : object.label || object.name}</span>
            {object.groupId && <span className="group-indicator" title="已编组"><Icon name="group" size={14} /></span>}</button>;
        })}
      </div>
      {ids.length > 0 && <div className="object-actions">
        <button onClick={() => useEditor.getState().change('对象置顶', (previous) => reorderObjects(previous, ids, 'front'))}>置顶</button>
        <button onClick={() => useEditor.getState().change('对象置底', (previous) => reorderObjects(previous, ids, 'back'))}>置底</button>
      </div>}
    </section>
  </aside>;
}
