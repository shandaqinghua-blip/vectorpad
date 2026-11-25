import { useRef, useState } from 'react';
import { addObjects, updateObjects } from '../core/doc';
import { editableLayer } from '../core/layers';
import type { Camera } from '../core/geometry';
import type { TextObject, Vec2 } from '../core/types';
import { useEditor } from '../store/editorStore';
import { makeText } from '../tools/drawTool';

type Props = { edit: { at: Vec2; layerId: string; object?: TextObject }; camera: Camera; view: { width: number; height: number }; onClose: () => void };

export function TextOverlay({ edit, camera, view, onClose }: Props) {
  const [value, setValue] = useState(edit.object?.text ?? '');
  const finished = useRef(false);
  const left = Math.max(8, Math.min(view.width - 244, camera.x + edit.at.x * camera.zoom));
  const top = Math.max(8, Math.min(view.height - 124, camera.y + edit.at.y * camera.zoom));

  function finish(save: boolean) {
    if (finished.current) return;
    finished.current = true;
    const state = useEditor.getState();
    if (save && value.trim() && value !== edit.object?.text) {
      if (edit.object) {
        const id = edit.object.id;
        state.change('编辑文字', (doc) => updateObjects(doc, [id], (object) => ({ ...object, text: value })), [id]);
      } else if (editableLayer(state.doc, edit.layerId)) {
        const object = makeText(edit.at, edit.layerId, value);
        state.change('添加文字', (doc) => addObjects(doc, [object]), [object.id]);
      } else state.setStatus('文字未添加，请选择可编辑图层');
      state.setTool('select');
    }
    onClose();
  }

  return <div className="text-overlay" style={{ left, top }} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) finish(true);
  }}>
    <textarea autoFocus aria-label="画布文字" placeholder="输入文字" value={value} maxLength={4000}
      style={{ fontFamily: edit.object?.fontFamily }} onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        // 中文输入法候选词的 Enter 和 Esc 交还给系统，避免提前提交文字。
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === 'Escape') { event.stopPropagation(); finish(false); }
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); finish(true); }
      }} />
    <div><span>Ctrl + Enter 保存</span><button onClick={() => finish(true)}>完成</button></div>
  </div>;
}
