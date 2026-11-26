import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { collaboration } from '../io/collaboration';
import { shareLink } from '../io/shareLink';
import { useEditor } from '../store/editorStore';

export default function ShareDialog({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const state = useSyncExternalStore(collaboration.subscribe, collaboration.snapshot);
  const [input, setInput] = useState('');
  const [url, setUrl] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setInfo('已复制'); }
    catch { setInfo('请从文本框手动复制。'); }
  }

  async function makeLink() {
    setBusy(true);
    setError('');
    setInfo('');
    setUrl('');
    try { setUrl(await shareLink(useEditor.getState().doc, location.href)); }
    catch (error) { setError(error instanceof Error ? error.message : '无法创建链接。'); }
    finally { setBusy(false); }
  }

  return <dialog className="share-dialog" ref={dialog} onCancel={close} aria-label="分享与协作">
    <h2>分享与协作</h2>
    <h3>只读链接</h3>
    <p className="muted">链接包含此刻的整份图稿。拿到链接的人可以查看。</p>
    <button disabled={busy} onClick={() => void makeLink()}>{busy ? '正在生成…' : '生成只读链接'}</button>
    {url && <div className="dialog-field"><textarea aria-label="只读链接" readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
      <button onClick={() => void copy(url)}>复制链接</button></div>}
    <h3>两人实时协作</h3>
    {state.phase === 'off' && <>
      <button onClick={() => { setInput(''); setInfo(''); void collaboration.invite(); }}>发起协作</button>
      <form onSubmit={(event) => {
        event.preventDefault();
        void collaboration.join(input);
        setInput('');
        setInfo('');
      }}>
        <label className="dialog-field">邀请连接码<textarea required value={input} onChange={(event) => setInput(event.target.value)} /></label>
        <button type="submit" disabled={!input.trim()}>加入协作</button>
      </form>
    </>}
    {state.phase === 'preparing' && <p role="status">正在准备连接码…</p>}
    {state.phase === 'waiting' && <>
      <p>{state.role === 'host' ? '把邀请连接码发给对方，再粘贴对方返回的确认码。' : '把确认码发回给发起方。连线后会打开对方共享的图稿。'}</p>
      <div className="dialog-field"><textarea aria-label={state.role === 'host' ? '生成的邀请连接码' : '生成的确认码'}
        value={state.code} readOnly onFocus={(event) => event.currentTarget.select()} />
        <button onClick={() => void copy(state.code ?? '')}>复制连接码</button></div>
      {state.role === 'host' && <form onSubmit={(event) => {
        event.preventDefault();
        void collaboration.answer(input);
      }}>
        <label className="dialog-field">对方的确认码<textarea required value={input} onChange={(event) => setInput(event.target.value)} /></label>
        <button type="submit" disabled={!input.trim()}>确认连接</button>
      </form>}
    </>}
    {state.phase === 'connected' && <p role="status">协作已连接。关闭此窗口可继续共同编辑。</p>}
    {info && <p role="status">{info}</p>}
    {(error || state.error) && <p className="error" role="alert">{error || state.error}</p>}
    <div className="dialog-actions">
      {state.phase !== 'off' && <button onClick={collaboration.stop}>结束协作</button>}
      <button className="primary" onClick={close}>返回画布</button>
    </div>
  </dialog>;
}
