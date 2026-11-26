import type { Doc } from '../core/types';
import { decodeBytes, encodeBytes, pack, unpack } from './compressed';
import { MAX_PROJECT_BYTES, parseProject } from './projectFile';

const MAX_LINK = 48_000;
export async function shareLink(doc: Doc, href: string) {
  const code = encodeBytes(await pack(JSON.stringify(doc)));
  if (code.length > MAX_LINK) throw new Error('图稿太大，无法放进链接。请保存工程文件，或通过实时协作传给对方。');
  const url = new URL(href);
  url.hash = `view=${code}`;
  return url.toString();
}

export async function readSharedProject(code: string) {
  if (!code || code.length > MAX_LINK) throw new Error('图稿链接无效或过大。');
  return parseProject(await unpack(decodeBytes(code), MAX_PROJECT_BYTES));
}
