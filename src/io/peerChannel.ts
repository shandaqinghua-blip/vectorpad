import { decodeBytes, encodeBytes, pack, unpack } from './compressed';
import { MAX_PROJECT_BYTES } from './projectFile';

const MAX_FRAME = 8 * 1024 * 1024;
const CHUNK = 12 * 1024;

export function openPeer() {
  return new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
}

export async function connectionCode(peer: RTCPeerConnection, type: 'offer' | 'answer') {
  await peer.setLocalDescription(type === 'offer' ? await peer.createOffer() : await peer.createAnswer());
  if (peer.iceGatheringState !== 'complete') await new Promise<void>((resolve) => {
    const done = () => {
      peer.removeEventListener('icegatheringstatechange', ready);
      clearTimeout(timer);
      resolve();
    };
    const ready = () => { if (peer.iceGatheringState === 'complete') done(); };
    const timer = window.setTimeout(done, 4500);
    peer.addEventListener('icegatheringstatechange', ready);
    ready();
  });
  const description = peer.localDescription;
  if (!description || peer.signalingState === 'closed') throw new Error('连接已关闭。');
  return encodeBytes(await pack(JSON.stringify(description)));
}

export async function loadCode(code: string, type: 'offer' | 'answer') {
  if (!code.trim() || code.trim().length > 16_000) throw new Error('连接码无效。');
  const description: unknown = JSON.parse(await unpack(decodeBytes(code.trim()), 65_536));
  if (!description || typeof description !== 'object' || !('type' in description) || description.type !== type ||
    !('sdp' in description) || typeof description.sdp !== 'string') throw new Error('请检查连接码的类型。');
  return { type, sdp: description.sdp };
}

export function wireChannel(channel: RTCDataChannel, receive: (message: string) => void, failure: (error: unknown) => void) {
  channel.binaryType = 'arraybuffer';
  let pending: Uint8Array<ArrayBuffer> | null = null, offset = 0;
  let reading = Promise.resolve(), writing = Promise.resolve();

  channel.addEventListener('message', (event: MessageEvent) => {
    if (!(event.data instanceof ArrayBuffer)) { failure(new Error('无法识别协作消息。')); return; }
    const bytes = new Uint8Array(event.data);
    if (!pending) {
      const length = bytes.length === 4 ? new DataView(bytes.buffer).getUint32(0) : 0;
      if (!length || length > MAX_FRAME) { failure(new Error('协作消息超过大小限制。')); return; }
      pending = new Uint8Array(length);
      offset = 0;
      return;
    }
    if (!bytes.length || offset + bytes.length > pending.length) { failure(new Error('协作消息不完整。')); return; }
    pending.set(bytes, offset);
    offset += bytes.length;
    if (offset !== pending.length) return;
    const frame = pending;
    pending = null;
    // 解压是异步的，串行处理可以保证同时编辑后的版本按顺序到达。
    reading = reading.then(async () => receive(await unpack(frame, MAX_PROJECT_BYTES))).catch(failure);
  });

  return (message: string) => {
    writing = writing.then(async () => {
      if (new Blob([message]).size > MAX_PROJECT_BYTES) throw new Error('图稿超过实时同步的大小限制。');
      const bytes = await pack(message);
      if (bytes.length > MAX_FRAME) throw new Error('压缩图稿超过实时同步的大小限制。');
      if (channel.readyState !== 'open') return;
      const header = new ArrayBuffer(4);
      new DataView(header).setUint32(0, bytes.length);
      channel.send(header);
      for (let start = 0; start < bytes.length; start += CHUNK) {
        while (channel.readyState === 'open' && channel.bufferedAmount > 256 * 1024) {
          await new Promise((resolve) => window.setTimeout(resolve, 30));
        }
        if (channel.readyState !== 'open') return;
        channel.send(bytes.subarray(start, start + CHUNK));
      }
    }).catch(failure);
  };
}
