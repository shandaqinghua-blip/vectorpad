import { useRef, useState } from 'react';
import type { ShapeVariant } from '../core/types';
import { SHAPE_NAMES } from '../tools/drawTool';
import { Icon } from './Icon';

export function ShapeLibrary({ active, choose }: { active: boolean; choose: (variant: ShapeVariant) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const shapes = Object.entries(SHAPE_NAMES).filter(([key, label]) => (key + label).includes(query.trim().toLowerCase()));
  return <>
    <button className="tool" aria-label="图形库" aria-pressed={active} title="流程图形库" onClick={() => { setQuery(''); dialog.current?.showModal(); }}><Icon name="diamond" size={18} /><span>图形</span></button>
    <dialog ref={dialog} className="shape-dialog" aria-label="图形库">
      <h2>图形库</h2>
      <label className="dialog-field">搜索图形<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="shape-presets">{shapes.map(([key, label]) => <button key={key} onClick={() => {
        choose(key as ShapeVariant); dialog.current?.close();
      }}><Icon name={key as ShapeVariant} size={27} /><span>{label}</span></button>)}</div>
      {!shapes.length && <p>没有匹配的图形。</p>}
      <div className="dialog-actions"><button onClick={() => dialog.current?.close()}>关闭</button></div>
    </dialog>
  </>;
}
