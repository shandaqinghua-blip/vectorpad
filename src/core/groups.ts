import type { Doc } from './types';

const cache = new WeakMap<Doc['objects'], Map<string, string[]>>();

export function groupMembers(doc: Doc, groupId: string): string[] {
  let groups = cache.get(doc.objects);
  if (!groups) {
    groups = new Map();
    for (const object of Object.values(doc.objects)) {
      if (!object.groupId) continue;
      const members = groups.get(object.groupId);
      if (members) members.push(object.id);
      else groups.set(object.groupId, [object.id]);
    }
    cache.set(doc.objects, groups);
  }
  return groups.get(groupId) ?? [];
}

export function expandGroups(doc: Doc, ids: string[]): string[] {
  const selection = new Set<string>();
  const expanded = new Set<string>();
  for (const id of ids) {
    const groupId = doc.objects[id]?.groupId;
    if (!groupId) selection.add(id);
    else if (!expanded.has(groupId)) {
      expanded.add(groupId);
      for (const member of groupMembers(doc, groupId)) selection.add(member);
    }
  }
  return [...selection];
}

export function toggleGroupSelection(doc: Doc, selection: string[], id: string): string[] {
  const affected = expandGroups(doc, [id]);
  if (!selection.includes(id)) return [...selection, ...affected];
  const removed = new Set(affected);
  return selection.filter((member) => !removed.has(member));
}
