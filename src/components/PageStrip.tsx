import { useRef, useState } from 'react';
import { addPage, deletePage, MAX_PAGES, pagesOf, renamePage } from '../core/pages';
import { useEditor } from '../store/editorStore';

export function PageStrip() {
  const doc = useEditor((state) => state.doc);
  const pages = pagesOf(doc);
  const active = doc.page?.current.id ?? doc.id;
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const editor = useEditor.getState();
  return <div className="page-strip" aria-label="页面">
    <div className="page-tabs">{pages.map(({ id, name }) => <button key={id} aria-pressed={id === active}
      onDoubleClick={() => { setName(name); dialog.current?.showModal(); }}
      onClick={() => editor.selectPage(id)}>{name}</button>)}</div>
    <button aria-label="添加页面" title="添加页面" disabled={pages.length >= MAX_PAGES} onClick={() => editor.change('添加页面', addPage, [])}>＋</button>
    <button aria-label="管理当前页" title="管理当前页" onClick={() => {
      setName(pages.find((page) => page.id === active)!.name); dialog.current?.showModal();
    }}>管理当前页</button>
    <dialog ref={dialog} aria-label="管理当前页">
      <form onSubmit={(event) => { event.preventDefault(); editor.change('重命名页面', (current) => renamePage(current, name)); dialog.current?.close(); }}>
        <h2>管理当前页</h2>
        <label className="dialog-field">页面名称<input value={name} required maxLength={120} onChange={(event) => setName(event.target.value)} /></label>
        <div className="dialog-actions">
          {pages.length > 1 && <button type="button" title="可通过撤销恢复" onClick={() => {
            editor.change('删除页面（可撤销）', deletePage, []); dialog.current?.close();
          }}>删除当前页</button>}
          <button type="button" onClick={() => dialog.current?.close()}>关闭</button>
          <button className="primary" type="submit">保存名称</button>
        </div>
      </form>
    </dialog>
  </div>;
}
