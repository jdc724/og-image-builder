// Saves work in this browser with IndexedDB, which has room for photos. Falls back to memory.
const memory = new Map();
let opening;
export let lasting = true;

const open = () =>
  (opening ??= new Promise((resolve) => {
    try {
      const ask = indexedDB.open('og-image-builder', 1);
      ask.onupgradeneeded = () => ask.result.createObjectStore('kv');
      ask.onsuccess = () => resolve(ask.result);
      ask.onerror = ask.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  }).then((db) => {
    lasting = Boolean(db);
    return db;
  }));

const run = async (mode, work) => {
  const db = await open();
  if (!db) return undefined;
  return new Promise((resolve, reject) => {
    const change = db.transaction('kv', mode);
    const ask = work(change.objectStore('kv'));
    change.oncomplete = () => resolve(ask.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
};
export const get = async (key) => (await run('readonly', (s) => s.get(key))) ?? memory.get(key);
/** Returns false when the browser refused to save, for example because it is out of space. */
export async function set(key, value) {
  memory.set(key, value);
  try {
    await run('readwrite', (s) => s.put(value, key));
    return lasting;
  } catch {
    return false;
  }
}
export async function remove(key) {
  memory.delete(key);
  await run('readwrite', (s) => s.delete(key));
}
export async function keys() {
  return (await run('readonly', (s) => s.getAllKeys())) ?? [...memory.keys()];
}
