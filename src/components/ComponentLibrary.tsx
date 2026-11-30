import { useEffect, useRef, useState } from 'react';
import { boundsUnion } from '../core/alignment';
import { addObjects, cloneObjects, visibleObjects } from '../core/doc';
import { editableLayer } from '../core/layers';
import type { Doc } from '../core/types';
import { componentSnapshot, loadComponents, MAX_COMPONENTS, updateComponents } from '../io/componentLibrary';
import { copySelection, useEditor } from '../store/editorStore';
import { drawingBounds } from './drawingMetrics';
import { Icon } from './Icon';
import { ComponentPreview } from './ComponentPreview';

export default function ComponentLibrary() {
  const [entries, setEntries] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const ids = useEditor((state) => state.selection);
  const form = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    void loadComponents().then((entries) => { if (active) setEntries(entries); })
      .catch(() => { if (active) setError('组件库暂时无法读取。'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function persist(component: Doc | string) {
    setBusy(true);
    setError('');
    try {
      setEntries(await updateComponents(component));
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : '组件库无法写入。');
      return false;
    } finally { setBusy(false); }
  }

  function insert(component: Doc) {
    const editor = useEditor.getState();
    if (!editableLayer(editor.doc, editor.activeLayerId)) {
      setError('请先选一个可编辑图层。');
      return;
    }
    const source = visibleObjects(component);
    if (!source.length) return;
    const box = boundsUnion(source.map(drawingBounds));
    const { width, height } = editor.doc.canvas;
    const position = { x: (width - box.width) / 2 - box.x, y: (height - box.height) / 2 - box.y };
    const objects = cloneObjects(source, editor.activeLayerId, position, false);
    editor.setTool('select');
    editor.change(`插入组件 · ${component.name}`, (doc) => addObjects(doc, objects), objects.map(({ id }) => id));
    setError('');
  }

  return <section className="panel-section component-library">
    <div className="section-heading"><h3>本地组件</h3>
      <button className="icon-button" type="button" aria-label="收藏所选对象" title="收藏所选对象"
        disabled={loading || busy || !ids.length || entries.length >= MAX_COMPONENTS} onClick={() => {
          const { doc, selection } = useEditor.getState();
          const object = doc.objects[selection[0]];
          setName(selection.length === 1 ? (object.label || object.name).slice(0, 120) : '新组件');
          form.current?.showModal();
        }}><Icon name="plus" size={17} /></button>
    </div>
    {loading ? <p className="muted">正在读取组件…</p> : !entries.length && <p className="muted">选中画布上的对象后，可收藏为可复用组件。</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="library-list">{entries.map((entry) => <div className="library-row" key={entry.id}>
      <button type="button" className="component-entry" onClick={() => insert(entry)} title={`插入 ${entry.name}`}>
        <ComponentPreview doc={entry} /><span className="component-caption"><span>{entry.name}</span><small>{Object.keys(entry.objects).length} 个对象</small></span>
      </button>
      <button type="button" className="icon-button" disabled={busy} aria-label={`移除组件 ${entry.name}`} title="移除组件"
        onClick={() => void persist(entry.id)}><Icon name="trash" size={15} /></button>
    </div>)}</div>
    <dialog ref={form} aria-label="收藏组件">
      <form onSubmit={async (event) => {
        event.preventDefault();
        const { doc, selection } = useEditor.getState();
        const objects = copySelection(doc, selection);
        if (!objects.length || !name.trim() || busy) return;
        if (await persist(componentSnapshot(name, doc, objects))) form.current?.close();
      }}>
        <h2>收藏组件</h2>
        <label className="dialog-field">组件名称<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions"><button type="button" onClick={() => form.current?.close()}>取消</button>
          <button type="submit" className="primary" disabled={busy || !name.trim()}>收藏</button></div>
      </form>
    </dialog>
  </section>;
}
