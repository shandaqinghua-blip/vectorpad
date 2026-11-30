import { useState } from 'react';
import { canSelect, reorderObjects } from '../core/doc';
import { isConnector } from '../core/connectors';
import { toggleGroupSelection } from '../core/groups';
import type { DrawObject } from '../core/types';
import { useEditor } from '../store/editorStore';
import { Icon } from './Icon';

export function objectTitle(object: DrawObject) {
  return object.type === 'text' ? object.text.split('\n')[0] || '文字' : object.label || object.name;
}

export function ObjectOutline() {
  const doc = useEditor((state) => state.doc);
  const ids = useEditor((state) => state.selection);
  const [value, setValue] = useState('');
  const needle = value.trim().toLocaleLowerCase();
  const editor = useEditor.getState();
  const total = Object.keys(doc.objects).length;
  const objects = [...doc.layers].reverse().flatMap((layer) => [...doc.zOrder[layer.id]].reverse().flatMap((id) => {
    const item = doc.objects[id];
    const matches = [item.name, item.label, item.type === 'text' ? item.text : undefined, layer.name].some((text) =>
      text?.toLocaleLowerCase().includes(needle));
    return !needle || matches ? [item] : [];
  }));
  return <section className="panel-section object-panel">
    <div className="section-heading"><h3>对象</h3><span>{needle ? `${objects.length} / ${total}` : total}</span></div>
    {total > 0 && <label className="search-field">
      <Icon name="search" size={15} />
      <input type="search" aria-label="搜索对象" value={value} placeholder="搜索名称、文字或图层" onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          const first = objects.find(({ id }) => canSelect(doc, id));
          if (first) editor.focusObject(first.id);
        }} />
    </label>}
    {!objects.length && <p className="muted">{total ? '没有符合条件的对象。' : '画板还没有对象。'}</p>}
    <div className="object-list">
      {objects.map((object) => {
        const { id, groupId } = object;
        const enabled = canSelect(doc, id);
        const title = objectTitle(object);
        return <div className="outline-row" key={id}>
          <button type="button" className="object-row" aria-label={title} title={title} aria-pressed={ids.includes(id)} disabled={!enabled}
            onClick={(event) => {
              editor.setTool('select');
              editor.setSelection(event.shiftKey ? toggleGroupSelection(doc, ids, id) : [id]);
            }} onDoubleClick={() => editor.focusObject(id)}>
            <Icon name={isConnector(object) ? 'connector' : object.type} size={16} /><span>{title}</span>
            {groupId && <span className="group-indicator" title="已编组"><Icon name="group" size={13} /></span>}
          </button>
          <button type="button" className="icon-button locate-button" aria-label={`定位 ${title}`} title="定位到画布" disabled={!enabled}
            onClick={() => editor.focusObject(id)}><Icon name="target" size={15} /></button>
        </div>;
      })}
    </div>
    {ids.length > 0 && <div className="object-actions">
      <button onClick={() => editor.change('对象置顶', (previous) => reorderObjects(previous, ids, 'front'))}>置顶</button>
      <button onClick={() => editor.change('对象置底', (previous) => reorderObjects(previous, ids, 'back'))}>置底</button>
    </div>}
  </section>;
}
