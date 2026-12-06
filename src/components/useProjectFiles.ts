import { useCallback, useEffect, useRef, useState } from 'react';
import { addObjects } from '../core/doc';
import { editableLayer } from '../core/layers';
import type { Doc } from '../core/types';
import { loadDraft, saveDraft } from '../io/autosave';
import { download, MAX_PROJECT_BYTES, parseProject, serializeProject } from '../io/projectFile';
import { useEditor } from '../store/editorStore';

function hasEdits(doc: Doc) {
  return Object.keys(doc.objects).length > 0
    || doc.layers.length > 1
    || doc.updatedAt !== doc.createdAt;
}

// 管理文件操作与草稿的先后顺序。布局组件只需要展示提示、调用这些操作。
export function useProjectFiles(doc: Doc) {
  const fileInput = useRef<HTMLInputElement>(null);
  const assetInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Doc | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState('正在检查草稿…');
  const [error, setError] = useState('');
  const pendingWrites = useRef(Promise.resolve());
  const offerDraft = useRef(true);

  useEffect(() => {
    let active = true;

    async function checkDraft() {
      try {
        const saved = await loadDraft();
        // 用户可能已在读取期间新建或打开文档，此时不能再提示恢复旧草稿。
        if (!active || !offerDraft.current) return;
        if (saved && hasEdits(saved)) {
          setDraft(saved);
          setSaveStatus('发现本地草稿');
        } else {
          setDraftReady(true);
        }
      } catch {
        if (active && offerDraft.current) setSaveStatus('自动保存不可用，请手动保存');
      }
    }

    void checkDraft();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    let active = true;
    setSaveStatus('正在保存草稿…');

    // 每次编辑排队写入，旧的慢事务不能覆盖新文档；提示只对应当前文档。
    pendingWrites.current = pendingWrites.current
      .then(() => saveDraft(doc))
      .then(() => {
        if (active && useEditor.getState().doc === doc) setSaveStatus('草稿已保存');
      })
      .catch(() => {
        if (active) setSaveStatus('自动保存失败，请手动保存');
      });

    return () => { active = false; };
  }, [doc, draftReady]);

  const dismissDraft = useCallback(() => {
    offerDraft.current = false;
    setDraft(null);
    setDraftReady(true);
  }, []);

  const saveFile = useCallback(() => {
    const { doc, setStatus } = useEditor.getState();
    const file = new Blob([serializeProject(doc)], { type: 'application/json;charset=utf-8' });
    download(file, `${doc.name}.vproj.json`);
    setStatus('已请求下载画布文件');
  }, []);

  const chooseProject = useCallback(() => fileInput.current?.click(), []);
  const chooseAsset = useCallback(() => assetInput.current?.click(), []);

  async function openFile(file: File) {
    try {
      if (file.size > MAX_PROJECT_BYTES) throw new Error('文件超过 32 MB，无法打开。');
      const opened = parseProject(await file.text());
      // 完整校验成功才替换文档，坏文件不会清空用户正在画的内容。
      useEditor.getState().replace(opened, `已打开 ${file.name}`);
      dismissDraft();
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '无法打开文件。');
    }
  }

  async function importFile(file: File) {
    try {
      const before = useEditor.getState();
      const targetLayer = before.activeLayerId;
      if (!editableLayer(before.doc, targetLayer)) throw new Error('请先选择可编辑图层。');

      const { importAsset } = await import('../io/importAsset');
      const { objects, warning } = await importAsset(file, before.doc, targetLayer);
      const now = useEditor.getState();
      const changedPage = now.doc.id !== before.doc.id
        || now.doc.page?.current.id !== before.doc.page?.current.id;
      // 解码图片期间可以继续操作。若用户切了页面，就不要把素材放到错误的位置。
      if (changedPage || !editableLayer(now.doc, targetLayer)) {
        throw new Error('导入期间画布已切换，请重试。');
      }

      now.setTool('select');
      now.change(`导入 ${objects.length} 个对象`, (doc) => addObjects(doc, objects), objects.map(({ id }) => id));
      setError(warning ?? '');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '无法导入素材。');
    }
  }

  async function handleDroppedFiles(files: File[]) {
    if (files.length !== 1) {
      setError('请一次拖入一个工程文件或素材。');
      return;
    }

    const file = files[0];
    if (/\.json$/i.test(file.name)) {
      await openFile(file);
    } else if (/\.(svg|png|jpe?g|webp)$/i.test(file.name)) {
      await importFile(file);
    } else {
      setError('请拖入工程文件（.vproj.json）或 PNG、JPEG、WebP、SVG。');
    }
  }

  function decideDraft(restore: boolean) {
    if (restore && draft) useEditor.getState().replace(draft, '已恢复草稿');
    dismissDraft();
  }

  return {
    fileInput, assetInput, draft, saveStatus, error,
    chooseProject, chooseAsset, saveFile, openFile, importFile, handleDroppedFiles,
    decideDraft, dismissDraft, clearError: () => setError(''),
  };
}
