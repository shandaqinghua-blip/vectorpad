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

export async function readLocal(key: string): Promise<string | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction('drafts', 'readonly').objectStore('drafts').get(key);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(typeof request.result === 'string' ? request.result : null);
  });
}

export async function updateLocal(key: string, update: (value: string | null) => string) {
  const db = await openDatabase();
  return new Promise<string>((resolve, reject) => {
    const transaction = db.transaction('drafts', 'readwrite');
    const store = transaction.objectStore('drafts');
    let value = '';
    const request = store.get(key);
    request.onsuccess = () => {
      try {
        value = update(typeof request.result === 'string' ? request.result : null);
        store.put(value, key);
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    };
    transaction.oncomplete = () => resolve(value);
    transaction.onabort = () => reject(transaction.error ?? new Error('本地写入中断。'));
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function loadDraft(): Promise<Doc | null> {
  const value = await readLocal('latest');
  return value === null ? null : parseProject(value);
}

export function saveDraft(doc: Doc) {
  return updateLocal('latest', () => serializeProject(doc));
}
