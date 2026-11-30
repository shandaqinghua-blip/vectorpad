import { lazy, Suspense, useState } from 'react';
import { updateObjects } from '../core/doc';
import { isConnector } from '../core/connectors';
import { FONT_FAMILIES } from '../core/types';
import type { ObjectStyle, TextFormat } from '../core/types';
import { useEditor } from '../store/editorStore';
import { Icon } from './Icon';
import { GeometryPanel } from './GeometryPanel';
import { ObjectOutline, objectTitle } from './ObjectOutline';
import { CanvasSettings } from './CanvasSettings';
import { LayerPanel } from './LayerPanel';
import { ArrangePanel } from './ArrangePanel';
import { ConnectorFields } from './ConnectorFields';
import { LayoutActions } from './LayoutActions';
import { PathActions } from './PathActions';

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

function Properties() {
  const doc = useEditor((state) => state.doc);
  const ids = useEditor((state) => state.selection);
  const defaultStyle = useEditor((state) => state.defaultStyle);
  const appearance = useEditor((state) => state.appearance);
  const displayed = ids.length ? doc.objects[ids[0]] : null;
  const style = displayed?.style ?? defaultStyle;
  const single = ids.length === 1 ? displayed : null;
  const selectedText = displayed?.type === 'text' ? displayed : null;
  const labelTarget = ids.length === 1 && displayed && (displayed.type === 'rect' || displayed.type === 'ellipse' || displayed.type === 'arrow') ? displayed : null;
  const canFill = displayed?.type !== 'line' && displayed?.type !== 'arrow' && displayed?.type !== 'freehand' && displayed?.type !== 'image';

  function applyStyle(patch: Partial<ObjectStyle>) {
    const editor = useEditor.getState();
    if (ids.length) editor.change('更新样式', (previous) => updateObjects(previous, ids, (object) => ({ ...object, style: { ...object.style, ...patch } })));
    else editor.setDefaultStyle(patch);
  }

  function applyText(patch: Partial<TextFormat>) {
    useEditor.getState().change('更新文字格式', (previous) => updateObjects(previous, ids, (object) => object.type === 'text' ? { ...object, ...patch } : object));
  }

  const bitmap = displayed?.type === 'image';
  return <>
    {displayed ? <div className="inspector-header">
      <Icon name={isConnector(displayed) ? 'connector' : displayed.type} size={16} />
      <h2 title={single ? objectTitle(single) : undefined}>{single ? objectTitle(single) : `${ids.length} 个对象`}</h2>
    </div> : <CanvasSettings />}
    {single && !isConnector(single) && <GeometryPanel key={single.id} object={single} />}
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
  </>;
}

const ComponentLibrary = lazy(() => import('./ComponentLibrary'));
const tabs = [['properties', '属性'], ['layers', '图层'], ['library', '组件']] as const;
type Tab = typeof tabs[number][0];

export function Inspector({ open }: { open: boolean }) {
  const [tab, setTab] = useState<Tab>('properties');
  return <aside className="inspector" id="editor-inspector" aria-label="属性面板" hidden={!open}>
    <nav className="dock-tabs" aria-label="侧栏面板">
      {tabs.map(([id, label]) => <button type="button" key={id} aria-pressed={tab === id}
        onClick={() => setTab(id)}>{label}</button>)}
    </nav>
    <div className="dock-body" key={tab}>
      {tab === 'properties' && <Properties />}
      {tab === 'layers' && <><LayerPanel /><ObjectOutline /></>}
      {tab === 'library' && <Suspense fallback={<p className="dock-loading">正在读取组件…</p>}><ComponentLibrary /></Suspense>}
    </div>
  </aside>;
}
