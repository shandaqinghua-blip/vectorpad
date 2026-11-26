import { keepCurrentPage, mergeDocuments, sameDrawing } from '../core/mergeDocuments';
import type { Doc } from '../core/types';
import { useEditor } from '../store/editorStore';
import { connectionCode, loadCode, openPeer, wireChannel } from './peerChannel';
import { parseProject } from './projectFile';

type Role = 'host' | 'guest';
type Status = { phase: 'off' | 'preparing' | 'waiting' | 'connected'; role?: Role; code?: string; error?: string };
type Revision = { rev: number; doc: Doc };
type StateMessage = { kind: 'state'; rev: number; doc: Doc; ack?: number; conflicts?: number };
type EditMessage = { kind: 'edit'; rev: number; doc: Doc; seq: number };

let status: Status = { phase: 'off' };
let session: Session | undefined;
const listeners = new Set<() => void>();
function report(next: Status) {
  status = next;
  for (const listener of listeners) listener();
}

class Session {
  readonly peer = openPeer();
  private channel?: RTCDataChannel;
  private unsubscribe?: () => void;
  private timer?: number;
  private applying = false;
  private send?: (value: string) => void;
  private sequence = 0;
  private authority?: Revision;
  private offered?: { seq: number; doc: Doc };
  private readonly revisions = new Map<number, Doc>();

  constructor(readonly role: Role) {
    this.peer.onconnectionstatechange = () => {
      if (session === this && (this.peer.connectionState === 'failed' || this.peer.connectionState === 'closed')) {
        this.fail('无法建立或维持直连。可尝试同一网络，或通过工程文件交接。');
      }
    };
    if (role === 'host') this.bind(this.peer.createDataChannel('vectorpad'));
    else this.peer.ondatachannel = (event) => { if (!this.channel) this.bind(event.channel); else event.channel.close(); };
  }

  close() {
    window.clearTimeout(this.timer);
    this.unsubscribe?.();
    this.channel?.close();
    this.peer.close();
  }

  fail(error: unknown) {
    if (session !== this) return;
    stop();
    report({ phase: 'off', error: error instanceof Error ? error.message : String(error) });
  }

  private bind(channel: RTCDataChannel) {
    this.channel = channel;
    this.send = wireChannel(channel, (message) => { if (session === this) this.receive(message); }, (error) => this.fail(error));
    channel.onclose = () => this.fail('对方已断开连接。');
    channel.onopen = () => {
      if (session !== this) return;
      report({ phase: 'connected', role: this.role });
      if (this.role === 'host') this.publishHost(useEditor.getState().doc);
      this.unsubscribe = useEditor.subscribe((state, previous) => {
        if (this.applying || state.doc === previous.doc) return;
        if (state.doc.id !== previous.doc.id) { this.fail('已切换工程，协作会话已结束。'); return; }
        this.schedule();
      });
    };
  }

  private schedule() {
    if (this.timer !== undefined) return;
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      const doc = useEditor.getState().doc;
      if (this.authority && sameDrawing(this.authority.doc, doc)) return;
      if (this.role === 'host') this.publishHost(doc);
      else if (!this.offered && this.authority) {
        this.offered = { seq: ++this.sequence, doc };
        this.transmit({ kind: 'edit', rev: this.authority.rev, ...this.offered });
      }
    }, 110);
  }

  private transmit(message: StateMessage | EditMessage) {
    this.send?.(JSON.stringify(message));
  }

  private publishHost(doc: Doc, ack?: number, conflicts?: number) {
    const rev = (this.authority?.rev ?? 0) + 1;
    this.authority = { rev, doc };
    this.revisions.set(rev, doc);
    while (this.revisions.size > 10) this.revisions.delete(this.revisions.keys().next().value!);
    this.transmit({ kind: 'state', rev, doc, ack, conflicts });
  }

  private display(doc: Doc, conflicts = 0, fresh = false) {
    const editor = useEditor.getState();
    const message = conflicts ? '同步完成。同一对象发生冲突时保留发起方的版本。' : '已同步协作图稿';
    if (!fresh && sameDrawing(editor.doc, doc)) {
      if (conflicts) editor.setStatus(message);
      return;
    }
    this.applying = true;
    try { editor.applyRemote(keepCurrentPage(doc, editor.doc), message); }
    finally { this.applying = false; }
  }

  private receive(source: string) {
    const message = JSON.parse(source) as StateMessage | EditMessage;
    if (!message || (message.kind !== 'state' && message.kind !== 'edit') || !Number.isSafeInteger(message.rev) || message.rev <= 0) {
      throw new Error('无法识别协作版本。');
    }
    const local = useEditor.getState().doc;
    if (this.role === 'host' && message.kind === 'edit') {
      if (!Number.isSafeInteger(message.seq) || message.seq <= 0) throw new Error('无法识别协作操作。');
      const base = this.revisions.get(message.rev);
      if (!base) { this.publishHost(local, message.seq, 1); return; }
      const incoming = parseProject(JSON.stringify(message.doc));
      if (incoming.id !== local.id) throw new Error('协作工程不匹配。');
      const { doc, conflicts } = mergeDocuments(base, local, incoming);
      this.display(doc, conflicts);
      this.publishHost(useEditor.getState().doc, message.seq, conflicts);
    }
    if (this.role === 'guest' && message.kind === 'state') {
      if ((this.authority && message.rev <= this.authority.rev) || (this.offered && message.ack !== this.offered.seq)) return;
      const incoming = parseProject(JSON.stringify(message.doc));
      const before = this.offered?.doc ?? this.authority?.doc;
      const result = before && before.id === local.id && !sameDrawing(before, local) ?
        mergeDocuments(before, incoming, local) : { doc: incoming, conflicts: 0 };
      this.authority = { doc: incoming, rev: message.rev };
      this.offered = undefined;
      this.display(result.doc, result.conflicts + (message.conflicts ?? 0), !before);
      if (!sameDrawing(incoming, result.doc)) this.schedule();
    }
  }
}

function stop() {
  const running = session;
  session = undefined;
  running?.close();
  report({ phase: 'off' });
}

async function start(role: Role, offer?: string) {
  stop();
  let current: Session | undefined;
  try {
    current = new Session(role);
    session = current;
    report({ phase: 'preparing', role });
    if (role === 'guest') await current.peer.setRemoteDescription(await loadCode(offer ?? '', 'offer'));
    const code = await connectionCode(current.peer, role === 'host' ? 'offer' : 'answer');
    if (session === current && status.phase === 'preparing') report({ phase: 'waiting', role, code });
  } catch (error) {
    if (current) current.fail(error);
    else report({ phase: 'off', error: error instanceof Error ? error.message : '浏览器无法建立协作连接。' });
  }
}

export const collaboration = {
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  snapshot: () => status,
  invite: () => start('host'),
  join: (code: string) => start('guest', code),
  answer: async (code: string) => {
    const running = session;
    if (running?.role !== 'host' || status.phase !== 'waiting') return;
    try { await running.peer.setRemoteDescription(await loadCode(code, 'answer')); }
    catch { if (session === running) report({ ...status, error: '确认码无效，请检查后重试。' }); }
  },
  stop,
};
