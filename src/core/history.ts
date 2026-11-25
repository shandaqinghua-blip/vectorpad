import type { Doc } from './types';

export type Command = { label: string; before: Doc; after: Doc; activeLayer?: { before: string; after: string } };
export type History = { undo: Command[]; redo: Command[] };
export const EMPTY_HISTORY: History = { undo: [], redo: [] };

export function record(history: History, command: Command): History {
  // 快照复用未改动的对象，所以精确还原对象顺序和时间戳不需要深拷贝整页。
  return { undo: [...history.undo, command].slice(-100), redo: [] };
}

export function step(history: History, direction: 'undo' | 'redo') {
  const from = history[direction];
  const command = from.at(-1);
  if (!command) return null;
  return direction === 'undo'
    ? { command, doc: command.before, history: { undo: from.slice(0, -1), redo: [...history.redo, command] } }
    : { command, doc: command.after, history: { undo: [...history.undo, command], redo: from.slice(0, -1) } };
}
