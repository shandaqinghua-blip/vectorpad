import { useEffect, useRef, useState } from 'react';
import { isConnector, resolveConnector, routingObstacles } from '../core/connectors';
import { pagesOf } from '../core/pages';
import { exportPng } from '../io/exportPng';
import { exportSvg } from '../io/exportSvg';
import { download } from '../io/projectFile';
import { useEditor } from '../store/editorStore';
import { drawingBounds, textSize } from './drawingMetrics';

type Format = 'svg' | 'png' | 'pdf';
type Scope = 'page' | 'selection' | 'all';

export function ExportDialog({ close }: { close: () => void }) {
  const doc = useEditor((state) => state.doc);
  const selection = useEditor((state) => state.selection);
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(doc.name);
  const [format, setFormat] = useState<Format>('svg');
  const [scope, setScope] = useState<Scope>('page');
  const [ratio, setRatio] = useState(1);
  const [transparent, setTransparent] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { dialog.current?.showModal(); }, []);

  function selectedArea() {
    const ids = new Set(selection);
    const obstacles = routingObstacles(doc.objects, doc.layers);
    const boxes = selection.flatMap((id) => {
      const source = doc.objects[id];
      if (!source?.visible || !doc.layers.some((layer) => layer.id === source.layerId && layer.visible && layer.opacity)) return [];
      const object = isConnector(source) ? resolveConnector(source, doc.objects, obstacles) : source;
      const box = drawingBounds(object);
      const margin = Math.max(object.type === 'arrow' && object.label ? 130 : 8, object.style.strokeWidth * Math.max(Math.abs(object.transform.scaleX), Math.abs(object.transform.scaleY)));
      return [{ x: box.x - margin, y: box.y - margin, width: box.width + margin * 2, height: box.height + margin * 2 }];
    });
    if (!boxes.length) throw new Error('请选中至少一个可见图形。');
    const x = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x))));
    const y = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y))));
    const r = Math.min(doc.canvas.width, Math.ceil(Math.max(...boxes.map((b) => b.x + b.width))));
    const b = Math.min(doc.canvas.height, Math.ceil(Math.max(...boxes.map((box) => box.y + box.height))));
    if (r <= x || b <= y) throw new Error('选中的图形在画布外。');
    return { ids, bounds: { x, y, width: r - x, height: b - y } };
  }

  async function submit() {
    setWorking(true);
    setError('');
    try {
      const area = scope === 'selection' ? selectedArea() : undefined;
      const pages = (format === 'pdf' && scope === 'all' ? pagesOf(doc) : [doc]).map((page) => ({
        ...exportSvg(page, textSize, format !== 'pdf' && transparent, area), ...(area?.bounds ?? page.canvas),
      }));
      const [first] = pages;
      let blob: Blob;
      if (format === 'svg') blob = new Blob([first.svg], { type: 'image/svg+xml' });
      else if (format === 'png') blob = await exportPng(first.svg, first.width, first.height, ratio);
      else blob = await (await import('../io/exportPdf')).exportPdf(pages);
      const fileName = `${name.trim() || doc.name}.${format}`;
      download(blob, fileName);
      useEditor.getState().setStatus(`已导出 ${fileName}（${pages.reduce((sum, page) => sum + page.count, 0)} 个对象）`);
      close();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '导出失败，请重试。');
    } finally { setWorking(false); }
  }

  return <dialog ref={dialog} onCancel={(event) => { if (working) event.preventDefault(); else close(); }} aria-label="导出图像">
    <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <h2>导出图像</h2>
      <label className="dialog-field">文件名<input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} /></label>
      <label className="dialog-field">格式<select aria-label="格式" value={format} onChange={(event) => {
        const next = event.target.value as Format;
        setFormat(next);
        if (next !== 'pdf' && scope === 'all') setScope('page');
      }}><option value="svg">SVG 矢量图</option><option value="png">PNG 图片</option><option value="pdf">PDF 文档</option></select></label>
      <label className="dialog-field">范围<select value={scope} onChange={(event) => setScope(event.target.value as Scope)}>
        <option value="page">当前页面</option><option value="selection" disabled={!selection.length}>仅选中对象</option>
        {format === 'pdf' && <option value="all">全部页面</option>}
      </select></label>
      {format === 'png' && <label className="dialog-field">分辨率<select aria-label="分辨率" value={ratio} onChange={(event) => setRatio(Number(event.target.value))}>
        {[1, 2, 3].map((scale) => <option key={scale} value={scale}>{scale} 倍</option>)}
      </select></label>}
      {format !== 'pdf' && <label className="check-label"><input type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)} />透明背景</label>}
      {format === 'pdf' && <p className="muted">PDF 以页面图像保存。需要保留矢量和可选择文字时，请选 SVG。</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" disabled={working} onClick={close}>取消</button><button className="primary" disabled={working} type="submit">{working ? '正在导出…' : '下载'}</button></div>
    </form>
  </dialog>;
}
