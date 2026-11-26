import { useEffect, useRef, useState } from 'react';
import { templateDoc, TEMPLATES } from '../core/templates';
import type { Template } from '../core/templates';
import { createDoc } from '../core/doc';
import { useEditor } from '../store/editorStore';

const presets = [[1280, 720], [1920, 1080], [1000, 1000], [1240, 1754]];

export function NewDocument({ close, onCreate }: { close: () => void; onCreate: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('未命名画布');
  const [width, setWidth] = useState(1280);
  const [height, setHeight] = useState(720);
  const [template, setTemplate] = useState<Template>('blank');
  const [background, setBackground] = useState('#FFFFFF');

  useEffect(() => { dialog.current?.showModal(); }, []);

  return <dialog ref={dialog} onCancel={close} aria-label="新建画布">
    <form onSubmit={(event) => {
      event.preventDefault();
      const title = name.trim() || '未命名画布';
      useEditor.getState().replace(template === 'blank' ? createDoc(title, { width, height, background }) :
        templateDoc(template, title, { width, height, background }), '已新建画布');
      onCreate();
      close();
    }}>
      <h2>新建画布</h2>
      <label className="dialog-field">画布名称<input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} /></label>
      <label className="dialog-field">画布模板<select value={template} onChange={(event) => {
        const next = event.target.value as Template;
        if (name === '未命名画布' || Object.values(TEMPLATES).includes(name as never)) setName(next === 'blank' ? '未命名画布' : TEMPLATES[next]);
        setTemplate(next);
      }}>{Object.entries(TEMPLATES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <div className="presets">{presets.map(([w, h]) => <button key={w} type="button" aria-pressed={w === width && h === height} onClick={() => { setWidth(w); setHeight(h); }}>{w} × {h}</button>)}</div>
      <div className="dialog-dimensions">
        <label className="dialog-field">宽度<input required type="number" min="200" max="4000" value={Number.isNaN(width) ? '' : width} onChange={(event) => setWidth(event.target.valueAsNumber)} /></label>
        <label className="dialog-field">高度<input required type="number" min="200" max="4000" value={Number.isNaN(height) ? '' : height} onChange={(event) => setHeight(event.target.valueAsNumber)} /></label>
      </div>
      <label className="dialog-field">背景<select aria-label="背景" value={background} onChange={(event) => setBackground(event.target.value)}><option value="#FFFFFF">白色</option><option value="#F3F4F6">浅灰</option><option value="transparent">透明</option></select></label>
      <div className="dialog-actions"><button type="button" onClick={close}>取消</button><button className="primary" type="submit">创建画布</button></div>
    </form>
  </dialog>;
}
