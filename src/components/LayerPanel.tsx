import { addLayer, editableLayer, makeLayer, moveToLayer, removeLayer, shiftLayer, updateLayer } from '../core/layers';
import { useEditor } from '../store/editorStore';
import { Icon } from './Icon';

export function LayerPanel() {
  const doc = useEditor((state) => state.doc);
  const activeId = useEditor((state) => state.activeLayerId);
  const selection = useEditor((state) => state.selection);
  const { change, selectLayer } = useEditor.getState();
  const index = doc.layers.findIndex((layer) => layer.id === activeId);
  const active = doc.layers[index];
  const canMove = editableLayer(doc, activeId) && selection.some((id) => doc.objects[id].layerId !== activeId);

  function create() {
    const layer = makeLayer(doc);
    change('新增图层', (previous) => addLayer(previous, layer), [], layer.id);
  }

  function remove() {
    const count = doc.zOrder[activeId].length;
    if (count && !window.confirm(`删除「${active.name}」及其中的 ${count} 个对象？可以撤销。`)) return;
    change('删除图层', (previous) => removeLayer(previous, activeId));
  }

  return <section className="panel-section" aria-labelledby="layers-title">
    <div className="layer-heading">
      <h3 id="layers-title"><Icon name="layers" size={16} />图层</h3>
      <button type="button" className="icon-button" aria-label="新增图层" title="新增图层" onClick={create}><Icon name="plus" size={16} /></button>
    </div>
    <div className="layer-list" role="group" aria-label="图层列表">
      {[...doc.layers].reverse().map((layer) => <div className="layer-row" key={layer.id}>
        <button type="button" className="layer-name" aria-pressed={layer.id === activeId} title={layer.name} onClick={() => selectLayer(layer.id)}>
          <span>{layer.name}</span><small>{doc.zOrder[layer.id].length}</small>
        </button>
        <button type="button" className="icon-button" aria-label={`${layer.visible ? '隐藏' : '显示'}${layer.name}`} title={layer.visible ? '隐藏图层' : '显示图层'}
          onClick={() => change(layer.visible ? '隐藏图层' : '显示图层', (previous) => updateLayer(previous, layer.id, { visible: !layer.visible }))}>
          <Icon name={layer.visible ? 'eye' : 'eyeOff'} size={15} />
        </button>
        <button type="button" className="icon-button" aria-label={`${layer.locked ? '解锁' : '锁定'}${layer.name}`} title={layer.locked ? '解锁图层' : '锁定图层'}
          onClick={() => change(layer.locked ? '解锁图层' : '锁定图层', (previous) => updateLayer(previous, layer.id, { locked: !layer.locked }))}>
          <Icon name={layer.locked ? 'lock' : 'unlock'} size={15} />
        </button>
      </div>)}
    </div>
    <label className="field-row"><span>图层名称</span><input key={`${active.id}:${active.name}`} maxLength={120} defaultValue={active.name}
      onBlur={(event) => {
        const name = event.target.value.trim() || active.name;
        event.target.value = name;
        change('重命名图层', (previous) => updateLayer(previous, activeId, { name }));
      }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>
    <label className="field-row"><span>图层不透明度</span><input key={`${active.id}:${active.opacity}`} type="number" min="0" max="100" defaultValue={Math.round(active.opacity * 100)}
      onBlur={(event) => {
        const value = event.target.valueAsNumber;
        if (value >= 0 && value <= 100) change('调整图层不透明度', (previous) => updateLayer(previous, activeId, { opacity: value / 100 }));
        else event.target.value = String(Math.round(active.opacity * 100));
      }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>
    <div className="layer-actions">
      <button type="button" disabled={!canMove} onClick={() => change('移动对象到图层', (previous) => moveToLayer(previous, selection, activeId))}>移入当前图层</button>
      <button type="button" className="icon-button" aria-label="上移图层" title="上移图层" disabled={index === doc.layers.length - 1}
        onClick={() => change('上移图层', (previous) => shiftLayer(previous, activeId, 1))}><Icon name="up" size={15} /></button>
      <button type="button" className="icon-button" aria-label="下移图层" title="下移图层" disabled={index === 0}
        onClick={() => change('下移图层', (previous) => shiftLayer(previous, activeId, -1))}><Icon name="down" size={15} /></button>
      <button type="button" className="icon-button" aria-label="删除图层" title="删除图层" disabled={doc.layers.length === 1 || active.locked}
        onClick={remove}><Icon name="trash" size={15} /></button>
    </div>
  </section>;
}
