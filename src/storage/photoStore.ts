/**
 * The album's pictures, in the browser's IndexedDB (they are too big for the save). The game
 * keeps only what each photo shows (GameState.photos) and finds its picture here by id.
 * Where IndexedDB is missing (very old browsers, some private windows) the pictures live only
 * until the page is closed.
 */
const DB = 'dinoworld-photos';
const STORE = 'photos';
const memory = new Map<number, string>();

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      resolve(null);
    };
  });
}

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) {
  return open().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        const req = work(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => {
          resolve(req.result);
          db.close();
        };
        req.onerror = () => {
          resolve(null);
          db.close();
        };
      }),
  );
}

export async function savePicture(id: number, url: string): Promise<void> {
  memory.set(id, url);
  await run('readwrite', (s) => s.put(url, id));
}

export async function loadPicture(id: number): Promise<string | null> {
  const here = memory.get(id);
  if (here) return here;
  const url = await run<unknown>('readonly', (s) => s.get(id));
  return typeof url === 'string' ? url : null;
}

export async function deletePicture(id: number): Promise<void> {
  memory.delete(id);
  await run('readwrite', (s) => s.delete(id));
}
