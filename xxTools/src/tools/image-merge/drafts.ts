const storeName = "drafts";
let connection: Promise<IDBDatabase> | undefined;

export function openDrafts(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("xxtools-image-merge", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export function readDraft<T>(
  database: IDBDatabase,
  key: IDBValidKey,
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const request = database
      .transaction(storeName)
      .objectStore(storeName)
      .get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function writeDraft(
  database: IDBDatabase,
  key: IDBValidKey,
  draft: object,
) {
  const transaction = database.transaction(storeName, "readwrite");
  transaction.objectStore(storeName).put(draft, key);
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function removeTabDrafts(tabId: number) {
  const database = await openDrafts();
  const transaction = database.transaction(storeName, "readwrite");
  transaction
    .objectStore(storeName)
    .delete(IDBKeyRange.bound([tabId], [tabId + 1], false, true));
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}
