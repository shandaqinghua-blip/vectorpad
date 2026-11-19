import { useEffect, useRef, useState } from 'react';
import { exportPng } from '../io/exportPng';
import { exportSvg } from '../io/exportSvg';
import { download } from '../io/projectFile';
import { useEditor } from '../store/editorStore';
import { textSize } from './drawingMetrics';

export function ExportDialog({ close }: { close: () => void }) {
  const doc = useEditor((state) => state.doc);
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(doc.name);
  const [format, setFormat] = useState<'svg' | 'png'>('svg');
  const [ratio, setRatio] = useState(1);
  const [transparent, setTransparent] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function submit() {
    setWorking(true);
    setError('');
    try {
      const { svg, count } = exportSvg(doc, textSize, transparent);
      const blob = format === 'svg' ? new Blob([svg], { type: 'image/svg+xml' }) : await exportPng(svg, doc.canvas.width, doc.canvas.height, ratio);
      const fileName = `${name.trim() || doc.name}.${format}`;
      download(blob, fileName);
      useEditor.getState().setStatus(`已导出 ${fileName}（${count} 个对象）`);
      close();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '导出失败，请重试。');
    } finally {
      setWorking(false);
    }
  }

  return <dialog ref={dialog} onCancel={(event) => { if (working) event.preventDefault(); else close(); }} aria-label="导出图像">
    <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <h2>导出图像</h2>
      <label className="dialog-field">文件名<input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} /></label>
      <label className="dialog-field">格式<select aria-label="格式" value={format} onChange={(event) => setFormat(event.target.value as 'svg' | 'png')}><option value="svg">SVG 矢量图</option><option value="png">PNG 图片</option></select></label>
      {format === 'png' && <label className="dialog-field">分辨率<select aria-label="分辨率" value={ratio} onChange={(event) => setRatio(Number(event.target.value))}>
        {[1, 2, 3].map((scale) => <option key={scale} value={scale}>{scale} 倍（{doc.canvas.width * scale} × {doc.canvas.height * scale}）</option>)}
      </select></label>}
      <label className="check-label"><input type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)} />透明背景</label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" disabled={working} onClick={close}>取消</button><button className="primary" disabled={working} type="submit">{working ? '正在导出…' : '下载'}</button></div>
    </form>
  </dialog>;
}
