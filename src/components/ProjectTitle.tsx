import { useRef, useState } from 'react';
import { useEditor } from '../store/editorStore';
import { Icon } from './Icon';

export function ProjectTitle({ name }: { name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState('');
  return <div className="project-title">
    <button className="document-name" type="button" aria-label="重命名工程" title={name} onClick={() => {
      setTitle(name);
      dialog.current?.showModal();
    }}><span>{name}</span><Icon name="pen" size={13} /></button>
    <dialog ref={dialog} aria-label="重命名工程">
      <form onSubmit={(event) => {
        event.preventDefault();
        const next = title.trim();
        if (next) useEditor.getState().change('重命名工程', (doc) => next === doc.name ? doc : { ...doc, name: next });
        dialog.current?.close();
      }}>
        <h2>重命名工程</h2>
        <label className="dialog-field">工程名称<input value={title} required maxLength={120} onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="dialog-actions"><button type="button" onClick={() => dialog.current?.close()}>取消</button>
          <button type="submit" className="primary" disabled={!title.trim()}>保存名称</button></div>
      </form>
    </dialog>
  </div>;
}
