// A thin layer over IndexedDB, the browser's database on this device.

/** Opens one table ("object store") in a database of its own. The function it returns runs one piece of work in it. */
export function table(database: string, name: string, options?: IDBObjectStoreParameters) {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(name, options);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('The storage on this device could not be opened.'));
    });

  /** Settles when the work is safely stored, or when the device turned it down (for example because it is full). */
  return async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | null): Promise<T | undefined> {
    const db = await open();
    try {
      return await new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(name, mode);
        const request = work(tx.objectStore(name));
        const fail = () => reject(tx.error ?? new Error('The storage on this device could not be written.'));
        tx.oncomplete = () => resolve(request ? request.result : undefined);
        tx.onerror = fail;
        tx.onabort = fail;
      });
    } finally {
      db.close();
    }
  };
}
