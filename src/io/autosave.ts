import type { Doc } from '../core/types';
import { parseProject, serializeProject } from './projectFile';

let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('vectorpad-local', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('草稿存储被占用。'));
  });
  return database;
}

export async function loadDraft(): Promise<Doc | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction('drafts', 'readonly').objectStore('drafts').get('latest');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      try { resolve(typeof request.result === 'string' ? parseProject(request.result) : null); }
      catch (error) { reject(error); }
    };
  });
}

export async function saveDraft(doc: Doc) {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('drafts', 'readwrite');
    transaction.objectStore('drafts').put(serializeProject(doc), 'latest');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('草稿写入中断。'));
    transaction.onerror = () => reject(transaction.error);
  });
}
