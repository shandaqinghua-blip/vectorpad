import { useEffect, useMemo, useState } from 'react';
import { pagesOf } from '../core/pages';
import type { Doc } from '../core/types';
import { exportSvg } from '../io/exportSvg';
import { readSharedProject } from '../io/shareLink';
import { download, serializeProject } from '../io/projectFile';
import { textSize } from './drawingMetrics';

export function SharedView({ code }: { code: string }) {
  const [doc, setDoc] = useState<Doc>();
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [url, setUrl] = useState('');
  const pages = useMemo(() => doc ? pagesOf(doc) : [], [doc]);
  const page = pages[active];
  useEffect(() => {
    let current = true;
    void readSharedProject(code).then((value) => { if (current) setDoc(value); })
      .catch(() => { if (current) setError('只读链接无效或图稿数据不完整。'); });
    return () => { current = false; };
  }, [code]);
  useEffect(() => {
    if (!page) return;
    const data = exportSvg(page, textSize);
    const objectUrl = URL.createObjectURL(new Blob([data.svg], { type: 'image/svg+xml' }));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [page]);
  const href = new URL(location.href);
  href.hash = '';
  return <main className="viewer">
    <header>
      <h1>{doc ? doc.name : 'VectorPad 图稿'}</h1>
      <div className="viewer-controls">
        {pages.length > 1 && <label>页面 <select value={active} onChange={(event) => setActive(Number(event.target.value))}>
          {pages.map(({ id, name }, index) => <option key={id} value={index}>{name}</option>)}
        </select></label>}
        {doc && <button onClick={() => download(new Blob([serializeProject(doc)], { type: 'application/json' }), `${doc.name}.vproj.json`)}>下载工程</button>}
        <a href={href.toString()}>打开编辑器</a>
      </div>
    </header>
    {error ? <p role="alert">{error}</p> : page && url ? <figure><img src={url} alt={page.name} /></figure> : <p role="status">正在读取图稿…</p>}
  </main>;
}
