import { canConnect, isConnector } from './connectors';
import { MAX_PAGES, pagesOf, withPages } from './pages';
import type { Doc, DrawObject, Page } from './types';

const equal = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const keys = <T>(array: T[], id: (item: T) => string) => new Map(array.map((item) => [id(item), item]));

export function mergeDocuments(base: Doc, host: Doc, guest: Doc) {
  let conflicts = 0;
  function choose<T>(previous: T, a: T, b: T): T {
    if (equal(b, previous) || equal(a, b)) return a;
    if (equal(a, previous)) return b;
    conflicts++;
    return a;
  }

  function mergePage(previous: Page, a: Page, b: Page): Page {
    const layers = choose(previous.layers, a.layers, b.layers);
    const validLayers = new Set(layers.map(({ id }) => id));
    const objects: Record<string, DrawObject> = Object.create(null);
    for (const id of new Set([...Object.keys(a.objects), ...Object.keys(b.objects)])) {
      const next = choose(previous.objects[id], a.objects[id], b.objects[id]);
      if (next && validLayers.has(next.layerId)) objects[id] = next;
    }

    // 删除页面、图层或锚点时，同时清理失去引用的连接。编组跨层时拆开，避免留下无效工程文件。
    const groups = new Map<string, DrawObject[]>();
    for (const object of Object.values(objects)) {
      if (isConnector(object) && (!canConnect(objects[object.binding.start.objectId]) || !canConnect(objects[object.binding.end.objectId]))) {
        delete objects[object.id];
      } else if (object.groupId) {
        const group = groups.get(object.groupId) ?? [];
        group.push(object); groups.set(object.groupId, group);
      }
    }
    for (const group of groups.values()) {
      if (group.length < 2 || group.some(({ layerId }) => layerId !== group[0].layerId)) {
        for (const object of group) {
          const { groupId: _group, ...rest } = object;
          objects[object.id] = rest;
        }
      }
    }

    const zOrder = Object.fromEntries(layers.map(({ id }) => {
      const old = previous.zOrder[id] ?? [], hostOrder = a.zOrder[id] ?? [], guestOrder = b.zOrder[id] ?? [];
      const remaining = new Set(Object.values(objects).filter(({ layerId }) => layerId === id).map((object) => object.id));
      const existing = new Set(old);
      const isCommon = (key: string) => existing.has(key) && remaining.has(key);
      const commonOrder = choose(old.filter(isCommon), hostOrder.filter(isCommon), guestOrder.filter(isCommon));
      const order = [...new Set([...commonOrder, ...hostOrder, ...guestOrder, ...remaining])].filter((key) => remaining.has(key));
      return [id, order];
    }));
    return { id: a.id, name: choose(previous.name, a.name, b.name), canvas: choose(previous.canvas, a.canvas, b.canvas),
      layers, objects, zOrder };
  }

  const beforePages = pagesOf(base), hostPages = pagesOf(host), guestPages = pagesOf(guest);
  const getId = (page: Page) => page.id;
  const old = keys(beforePages, getId), a = keys(hostPages, getId), b = keys(guestPages, getId);
  const pages = [...new Set([...hostPages.map(getId), ...guestPages.map(getId)])].flatMap((id) => {
    const previous = old.get(id), first = a.get(id), second = b.get(id);
    if (previous && first && second && !equal(first, previous) && !equal(second, previous) && !equal(first, second)) {
      return [mergePage(previous, first, second)];
    }
    return choose(previous, first, second) ?? [];
  });
  const count = pages.length;
  if (!count || count > MAX_PAGES) return { doc: host, conflicts: conflicts + 1 };
  const result = withPages(host, pages, host.page?.current.id ?? host.id);
  return { doc: { ...result, name: choose(base.name, host.name, guest.name),
    updatedAt: host.updatedAt > guest.updatedAt ? host.updatedAt : guest.updatedAt }, conflicts };
}

export function sameDrawing(a: Doc, b: Doc) {
  if (a === b) return true;
  return a.id === b.id && a.name === b.name && equal(pagesOf(a), pagesOf(b));
}

export function keepCurrentPage(doc: Doc, local: Doc) {
  return doc.id === local.id ? withPages(doc, pagesOf(doc), local.page?.current.id ?? local.id) : doc;
}
