import { Fragment, lazy, Suspense, useCallback, useState } from 'react';
import type { DragEvent } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { Icon } from './components/Icon';
import { Inspector } from './components/Inspector';
import { ProjectTitle } from './components/ProjectTitle';
import { PageStrip } from './components/PageStrip';
import { ShapeLibrary } from './components/ShapeLibrary';
import { NewDocument } from './components/NewDocument';
import { useProjectFiles } from './components/useProjectFiles';
import { useEditorShortcuts } from './components/useEditorShortcuts';
import type { ShapeVariant } from './core/types';
import { useEditor } from './store/editorStore';
import { SHAPE_NAMES, TOOLS } from './tools/drawTool';
import type { Tool } from './tools/drawTool';

const ExportDialog = lazy(() => import('./components/ExportDialog').then(({ ExportDialog }) => ({ default: ExportDialog })));
const ShareDialog = lazy(() => import('./components/ShareDialog'));
type Dialog = 'new' | 'export' | 'share' | null;
const toolOrder = ['select', 'hand', 'rect', 'ellipse', 'line', 'arrow', 'connector', 'freehand', 'pen', 'nodes', 'text'] as const;

export function App() {
  const doc = useEditor((state) => state.doc);
  const tool = useEditor((state) => state.tool);
  const selected = useEditor((state) => state.selection.length);
  const history = useEditor((state) => state.history);
  const clipboard = useEditor((state) => state.clipboard.length);
  const status = useEditor((state) => state.status);
  const {
    fileInput, assetInput, draft, saveStatus, error,
    chooseProject, chooseAsset, saveFile, openFile, importFile, handleDroppedFiles,
    decideDraft, dismissDraft, clearError,
  } = useProjectFiles(doc);
  const [variant, setVariant] = useState<ShapeVariant>();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [inspectorOpen, setInspectorOpen] = useState(() => matchMedia('(min-width: 761px)').matches);
  const [grid, setGrid] = useState(true);
  const [snapping, setSnapping] = useState(true);
  const [fileOverCanvas, setFileOverCanvas] = useState(false);

  function previewFileDrop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setFileOverCanvas(true);
  }

  function leaveDropArea(event: DragEvent<HTMLDivElement>) {
    // 从画布移到画布内部的按钮时，拖放提示仍应保留。
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    setFileOverCanvas(false);
  }

  function dropOnCanvas(event: DragEvent<HTMLDivElement>) {
    setFileOverCanvas(false);
    if (!event.dataTransfer.types.includes('Files') && !event.dataTransfer.files.length) return;
    // 阻止浏览器跳到本地文件地址，避免丢失当前工作台。
    event.preventDefault();
    void handleDroppedFiles(Array.from(event.dataTransfer.files));
  }

  const chooseTool = useCallback((tool: Tool) => {
    setVariant(undefined);
    useEditor.getState().setTool(tool);
  }, []);
  const showExport = useCallback(() => setDialog('export'), []);
  useEditorShortcuts({ save: saveFile, open: chooseProject, export: showExport, chooseTool });

  const editor = useEditor.getState();
  const toolName = tool === 'rect' && variant ? SHAPE_NAMES[variant] : TOOLS.find(([id]) => id === tool)?.[1];
  const canvasSize = `${doc.canvas.width} × ${doc.canvas.height}`;

  return <main className="application">
    <header className="topbar">
      <div className="brand" title="矢量画板"><span className="brand-icon"><Icon name="brand" size={20} /></span><span>VectorPad</span></div>
      <span className="divider brand-divider" />
      <ProjectTitle name={doc.name} />
      <div className="top-actions" aria-label="文档操作">
        <button aria-label="新建" onClick={() => setDialog('new')} title="新建画布"><Icon name="plus" size={17} /><span>新建</span></button>
        <button aria-label="打开" onClick={chooseProject} title="打开（Ctrl+O，也可拖入工程文件）"><Icon name="open" size={17} /><span>打开</span></button>
        <button aria-label="保存" onClick={saveFile} title="保存（Ctrl+S）"><Icon name="save" size={17} /><span>保存</span></button>
        <span className="divider" />
        <button aria-label="撤销" title="撤销（Ctrl+Z）" disabled={!history.undo.length} onClick={() => editor.travel('undo')}><Icon name="undo" size={17} /></button>
        <button aria-label="重做" title="重做（Ctrl+Shift+Z）" disabled={!history.redo.length} onClick={() => editor.travel('redo')}><Icon name="redo" size={17} /></button>
        <span className="divider" />
        <button aria-label="导入素材" title="导入 PNG、JPEG、WebP 或 SVG" onClick={chooseAsset}><Icon name="image" size={17} /><span>导入</span></button>
        <button aria-label="分享与协作" title="分享与协作" onClick={() => setDialog('share')}><Icon name="share" size={16} /><span>分享</span></button>
        <button className="primary" aria-label="导出" onClick={() => setDialog('export')} title="导出（Ctrl+E）"><Icon name="export" size={17} /><span>导出</span></button>
      </div>
    </header>
    <input ref={fileInput} type="file" hidden accept=".json,.vproj.json,application/json" onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void openFile(file);
    }} />
    <input ref={assetInput} type="file" hidden accept=".png,.jpg,.jpeg,.webp,.svg" onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void importFile(file);
    }} />
    <div className={`workspace${inspectorOpen ? '' : ' inspector-closed'}`}>
      <nav className="toolbar" aria-label="绘图工具">
        {toolOrder.map((id) => {
          const [, label, key] = TOOLS.find(([tool]) => tool === id)!;
          return <Fragment key={id}>
            {(id === 'rect' || id === 'freehand' || id === 'text') && <span className="tool-divider" />}
            <button type="button" className="tool" aria-label={label} title={`${label}（${key}）`}
              aria-pressed={tool === id && !(id === 'rect' && variant)}
              onClick={() => chooseTool(id)}><Icon name={id} size={18} /><span>{label}</span></button>
          </Fragment>;
        })}
        <span className="tool-divider" />
        <ShapeLibrary active={tool === 'rect' && !!variant} choose={(choice) => { setVariant(choice); editor.setTool('rect'); }} />
      </nav>
      <div className="center" onDragOver={previewFileDrop} onDragLeave={leaveDropArea} onDrop={dropOnCanvas}>
        {fileOverCanvas && <div className="file-drop-hint" role="status">松开文件以打开工程或导入素材</div>}
        <div className="canvas-header">
          <PageStrip />
          <div className="canvas-actions" aria-label="画布操作">
            <button className="selection-action" aria-label="复制对象" title="复制（Ctrl+C）" disabled={!selected} onClick={editor.copy}><Icon name="copy" size={17} /></button>
            <button className="selection-action" aria-label="粘贴对象" title="粘贴（Ctrl+V）" disabled={!clipboard} onClick={() => editor.paste()}><Icon name="paste" size={17} /></button>
            <button className="selection-action" aria-label="删除对象" title="删除（Delete）" disabled={!selected} onClick={editor.removeSelection}><Icon name="trash" size={17} /></button>
            <span className="divider selection-action" />
            <button aria-label="网格" aria-pressed={grid} title="显示网格" onClick={() => setGrid(!grid)}><Icon name="grid" size={17} /></button>
            <button aria-label="吸附" aria-pressed={snapping} title="吸附（Alt 临时关闭）" onClick={() => setSnapping(!snapping)}><Icon name="snap" size={17} /></button>
            <button aria-label="属性面板" aria-controls="editor-inspector" aria-expanded={inspectorOpen} title={inspectorOpen ? '收起属性面板' : '打开属性面板'}
              onClick={() => setInspectorOpen(!inspectorOpen)}><Icon name="dock" size={18} /></button>
          </div>
        </div>
        {tool === 'pen' && <div className="canvas-hint">点击添加节点，Enter 结束，点首节点可闭合，Esc 取消。</div>}
        {draft && <div className="notice" role="status"><span>恢复「{draft.name}」的草稿？ <small>{new Date(draft.updatedAt).toLocaleString('zh-CN')}</small></span><button onClick={() => decideDraft(true)}>恢复</button><button onClick={() => decideDraft(false)}>放弃</button></div>}
        {error && <div className="notice error" role="alert"><span>{error}</span><button onClick={clearError}>关闭</button></div>}
        <CanvasStage key={doc.page?.current.id ?? doc.id} showGrid={grid} snapping={snapping} variant={variant} />
      </div>
      <Inspector open={inspectorOpen} />
    </div>
    <footer className="statusbar"><span className="status-mode">{toolName}{selected ? ` · ${selected} 个选中` : ''}</span>
      <span className="status-message" aria-live="polite">{status !== '就绪' && status}</span>
      <span className="status-size">{canvasSize}</span>
      <span className="status-save" data-saved={saveStatus === '草稿已保存'} aria-live="polite">{saveStatus}</span>
    </footer>
    {dialog === 'new' && <NewDocument close={() => setDialog(null)} onCreate={dismissDraft} />}
    <Suspense fallback={null}>
      {dialog === 'export' && <ExportDialog close={() => setDialog(null)} />}
      {dialog === 'share' && <ShareDialog close={() => setDialog(null)} />}
    </Suspense>
  </main>;
}
