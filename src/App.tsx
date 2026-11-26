import { useEffect, useRef, useState } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { ExportDialog } from './components/ExportDialog';
import { Icon } from './components/Icon';
import { Inspector } from './components/Inspector';
import { NewDocument } from './components/NewDocument';
import { deleteObjects, updateObjects, visibleObjects } from './core/doc';
import { isConnector } from './core/connectors';
import type { Doc } from './core/types';
import { loadDraft, saveDraft } from './io/autosave';
import { download, parseProject, serializeProject } from './io/projectFile';
import { useEditor } from './store/editorStore';
import { TOOLS } from './tools/drawTool';

function saveFile() {
  const { doc, setStatus } = useEditor.getState();
  download(new Blob([serializeProject(doc)], { type: 'application/json;charset=utf-8' }), `${doc.name}.vproj.json`);
  setStatus('已请求下载画布文件');
}

function removeSelection() {
  const { selection, change } = useEditor.getState();
  change('删除对象', (doc) => deleteObjects(doc, selection), []);
}

type Dialog = 'new' | 'export' | null;

export function App() {
  const doc = useEditor((state) => state.doc);
  const tool = useEditor((state) => state.tool);
  const selected = useEditor((state) => state.selection.length);
  const history = useEditor((state) => state.history);
  const clipboard = useEditor((state) => state.clipboard.length);
  const status = useEditor((state) => state.status);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingWrites = useRef(Promise.resolve());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [grid, setGrid] = useState(true);
  const [snapping, setSnapping] = useState(true);
  const [draft, setDraft] = useState<Doc | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState('正在检查草稿…');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void loadDraft().then((saved) => {
      if (!active) return;
      if (saved && (Object.keys(saved.objects).length > 0 || saved.layers.length > 1 || saved.updatedAt !== saved.createdAt)) {
        setDraft(saved);
        setSaveStatus('发现本地草稿');
      } else setDraftReady(true);
    }).catch(() => { if (active) setSaveStatus('自动保存不可用，请手动保存'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    setSaveStatus('正在保存草稿…');
    // 按文档更新顺序写入，避免较早的慢事务覆盖最近一次编辑。
    pendingWrites.current = pendingWrites.current.then(() => saveDraft(doc)).then(() => {
      if (useEditor.getState().doc === doc) setSaveStatus('草稿已保存');
    }).catch(() => setSaveStatus('自动保存失败，请手动保存'));
  }, [doc, draftReady]);

  useEffect(() => {
    const keys = new Map<string, typeof TOOLS[number][0]>(TOOLS.map(([id, , key]) => [key.toLowerCase(), id]));
    function keyboard(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]')) return;
      const key = event.key.toLowerCase();
      const modifier = event.ctrlKey || event.metaKey;
      const state = useEditor.getState();
      if (modifier && (key === 's' || key === 'o' || key === 'e')) {
        event.preventDefault();
        if (key === 's') saveFile();
        if (key === 'o') fileInput.current?.click();
        if (key === 'e') setDialog('export');
        return;
      }
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable=true]')) return;
      if (modifier) {
        const actions: Record<string, () => void> = {
          z: () => state.travel(event.shiftKey ? 'redo' : 'undo'), y: () => state.travel('redo'),
          c: state.copy, v: () => state.paste(), d: () => state.paste(true),
          g: () => state.group(event.shiftKey),
          a: () => { state.setTool('select'); state.setSelection(visibleObjects(state.doc).map((object) => object.id)); },
        };
        if (actions[key]) { event.preventDefault(); actions[key](); }
      } else if (key === 'escape') state.setSelection([]);
      else if (key === 'delete' || key === 'backspace') { event.preventDefault(); removeSelection(); }
      else if (key.startsWith('arrow') && state.selection.length > 0) {
        event.preventDefault();
        const distance = event.shiftKey ? 10 : 1;
        const dx = key === 'arrowleft' ? -distance : key === 'arrowright' ? distance : 0;
        const dy = key === 'arrowup' ? -distance : key === 'arrowdown' ? distance : 0;
        state.change('微调位置', (previous) => updateObjects(previous, state.selection, (object) => isConnector(object) ? object :
          { ...object, transform: { ...object.transform, x: object.transform.x + dx, y: object.transform.y + dy } }));
      } else if (keys.has(key)) state.setTool(keys.get(key)!);
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, []);

  async function openFile(file: File) {
    try {
      if (file.size > 32 * 1024 * 1024) throw new Error('文件超过 32 MB，无法打开。');
      useEditor.getState().replace(parseProject(await file.text()), `已打开 ${file.name}`);
      setError(''); setDraft(null); setDraftReady(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '无法打开文件。');
    }
  }

  function decideDraft(restore: boolean) {
    if (restore && draft) useEditor.getState().replace(draft, '已恢复草稿');
    setDraft(null);
    setDraftReady(true);
  }

  const editor = useEditor.getState();
  const toolName = TOOLS.find(([id]) => id === tool)?.[1];

  return <main className="application">
    <header className="topbar">
      <div className="brand"><span className="brand-icon"><Icon name="brand" size={22} /></span><span>矢量画板</span></div>
      <div className="document-name" title={doc.name}>{doc.name}</div>
      <div className="top-actions" aria-label="文档操作">
        <button aria-label="新建" onClick={() => setDialog('new')}><Icon name="plus" /><span>新建</span></button>
        <button aria-label="打开" onClick={() => fileInput.current?.click()} title="打开（Ctrl+O）"><Icon name="open" /><span>打开</span></button>
        <button aria-label="保存" onClick={saveFile} title="保存（Ctrl+S）"><Icon name="save" /><span>保存</span></button>
        <span className="divider" />
        <button aria-label="撤销" title="撤销（Ctrl+Z）" disabled={!history.undo.length} onClick={() => editor.travel('undo')}><Icon name="undo" /></button>
        <button aria-label="重做" title="重做（Ctrl+Shift+Z）" disabled={!history.redo.length} onClick={() => editor.travel('redo')}><Icon name="redo" /></button>
        <button className="primary" aria-label="导出" onClick={() => setDialog('export')} title="导出（Ctrl+E）"><Icon name="export" /><span>导出</span></button>
      </div>
    </header>
    <input ref={fileInput} type="file" hidden accept=".json,.vproj.json,application/json" onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void openFile(file);
    }} />
    <div className="workspace">
      <nav className="toolbar" aria-label="绘图工具">
        {TOOLS.map(([id, label, key]) => <button type="button" className="tool" key={id} aria-label={label} title={`${label}（${key}）`} aria-pressed={tool === id} onClick={() => editor.setTool(id)}><Icon name={id} /><span>{label}</span></button>)}
        <span className="tool-divider" />
        <button className="tool" aria-label="网格" aria-pressed={grid} title="显示网格" onClick={() => setGrid(!grid)}><Icon name="grid" /><span>网格</span></button>
        <button className="tool" aria-label="吸附" aria-pressed={snapping} title="对象、画布和网格吸附（Alt 临时关闭）" onClick={() => setSnapping(!snapping)}><Icon name="snap" /><span>吸附</span></button>
      </nav>
      <div className="center">
        <div className="canvas-header">
          <span className="canvas-title">画布 <small>{doc.canvas.width} × {doc.canvas.height}</small></span>
          <div className="canvas-actions">
            <button aria-label="复制对象" title="复制（Ctrl+C）" disabled={!selected} onClick={editor.copy}><Icon name="copy" size={17} /></button>
            <button aria-label="粘贴对象" title="粘贴（Ctrl+V）" disabled={!clipboard} onClick={() => editor.paste()}><Icon name="paste" size={17} /></button>
            <button aria-label="删除对象" title="删除（Delete）" disabled={!selected} onClick={removeSelection}><Icon name="trash" size={17} /></button>
          </div>
        </div>
        {draft && <div className="notice" role="status"><span>恢复「{draft.name}」的草稿？ <small>{new Date(draft.updatedAt).toLocaleString('zh-CN')}</small></span><button onClick={() => decideDraft(true)}>恢复</button><button onClick={() => decideDraft(false)}>放弃</button></div>}
        {error && <div className="notice error" role="alert"><span>{error}</span><button onClick={() => setError('')}>关闭</button></div>}
        <CanvasStage showGrid={grid} snapping={snapping} />
      </div>
      <Inspector />
    </div>
    <footer className="statusbar"><span>{toolName} · {selected} 个选中</span><span aria-live="polite">{status}</span><span aria-live="polite">{saveStatus}</span></footer>
    {dialog === 'new' && <NewDocument close={() => setDialog(null)} />}
    {dialog === 'export' && <ExportDialog close={() => setDialog(null)} />}
  </main>;
}
