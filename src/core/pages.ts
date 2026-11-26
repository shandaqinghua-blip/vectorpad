import { createDoc, makeId } from './doc';
import type { Doc, Page } from './types';

export const MAX_PAGES = 24;

export function pagesOf(doc: Doc): Page[] {
  const { canvas, layers, objects, zOrder, page } = doc;
  const current: Page = { ...(page?.current ?? { id: doc.id, name: '第 1 页' }), canvas, layers, objects, zOrder };
  if (!page) return [current];
  const byId = new Map([current, ...page.others].map((item) => [item.id, item]));
  return page.order.map((id) => byId.get(id)!);
}

export function withPages(doc: Doc, pages: Page[], active: string): Doc {
  const { id, name, ...content } = pages.find((item) => item.id === active) ?? pages[0];
  return { ...doc, ...content, page: {
    current: { id, name }, order: pages.map((item) => item.id), others: pages.filter((item) => item.id !== id),
  } };
}

export function switchPage(doc: Doc, id: string): Doc {
  const pages = pagesOf(doc);
  return (doc.page?.current.id ?? doc.id) === id || !pages.some((page) => page.id === id) ? doc : withPages(doc, pages, id);
}

export function addPage(doc: Doc): Doc {
  const pages = pagesOf(doc);
  if (pages.length >= MAX_PAGES) return doc;
  const { canvas, layers, objects, zOrder } = createDoc(undefined, { ...doc.canvas });
  const id = makeId();
  let number = pages.length + 1;
  while (pages.some((page) => page.name === `第 ${number} 页`)) number++;
  return withPages(doc, [...pages, { id, name: `第 ${number} 页`, canvas, layers, objects, zOrder }], id);
}

export function renamePage(doc: Doc, name: string): Doc {
  const id = doc.page?.current.id ?? doc.id;
  const trimmed = name.trim().slice(0, 120);
  return trimmed ? withPages(doc, pagesOf(doc).map((page) => page.id === id ? { ...page, name: trimmed } : page), id) : doc;
}

export function deletePage(doc: Doc): Doc {
  const id = doc.page?.current.id ?? doc.id;
  const pages = pagesOf(doc);
  if (pages.length <= 1) return doc;
  const index = pages.findIndex((page) => page.id === id);
  const remaining = pages.filter((page) => page.id !== id);
  return withPages(doc, remaining, remaining[Math.min(index, remaining.length - 1)].id);
}
