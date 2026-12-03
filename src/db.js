// On-device storage (IndexedDB). Every event is written the moment it's tapped.
// Two stores: matches (match info + clock) and events (one row per event).

const DB_NAME = 'msp-stats';
const DB_VERSION = 1;
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('matches', { keyPath: 'id' });
        db.createObjectStore('events', { keyPath: 'id' }).createIndex('matchId', 'matchId');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const saveMatch = (meta) => run('matches', 'readwrite', (s) => s.put(meta));
export const saveEvent = (ev) => run('events', 'readwrite', (s) => s.put(ev));
export const loadMatches = () => run('matches', 'readonly', (s) => s.getAll());
export const loadEvents = (matchId) => run('events', 'readonly', (s) => s.index('matchId').getAll(matchId));
