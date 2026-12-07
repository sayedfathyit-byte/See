import { Capacitor, registerPlugin } from '@capacitor/core';

export interface SavedAccount {
  id: string;
  mode: 'guest' | 'member';
  name: string;
  username?: string;
  password?: string;
  avatarIndex: number;
  updatedAt: number;
}

interface SavedAccountsPlugin {
  load(): Promise<{ payload: string }>;
  save(options: { payload: string }): Promise<void>;
}

const NativeSavedAccounts = registerPlugin<SavedAccountsPlugin>('SeeSavedAccounts');
const DATABASE_NAME = 'seechat-private-vault-v1';
const OBJECT_STORE = 'vault';
const ACCOUNT_KEY = 'accounts';
const CRYPTO_KEY = 'aes-key';

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(OBJECT_STORE)) request.result.createObjectStore(OBJECT_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('تعذر فتح مخزن الحسابات'));
  });
}

function readValue<T>(database: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const request = database.transaction(OBJECT_STORE, 'readonly').objectStore(OBJECT_STORE).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error || new Error('تعذر قراءة الحسابات'));
  });
}

function writeValues(database: IDBDatabase, values: Array<[string, unknown]>): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(OBJECT_STORE, 'readwrite');
    const store = transaction.objectStore(OBJECT_STORE);
    values.forEach(([key, value]) => store.put(value, key));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('تعذر حفظ الحسابات'));
    transaction.onabort = () => reject(transaction.error || new Error('تعذر حفظ الحسابات'));
  });
}

async function getBrowserKey(database: IDBDatabase) {
  let key = await readValue<CryptoKey>(database, CRYPTO_KEY);
  if (!key) {
    key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await writeValues(database, [[CRYPTO_KEY, key]]);
  }
  return key;
}

async function loadBrowserAccounts(): Promise<SavedAccount[]> {
  if (!globalThis.crypto?.subtle || !globalThis.indexedDB) throw new Error('الحفظ الآمن غير مدعوم في هذا المتصفح');
  const database = await openVault();
  try {
    const record = await readValue<{ iv: number[]; ciphertext: number[] }>(database, ACCOUNT_KEY);
    if (!record) return [];
    const key = await getBrowserKey(database);
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(record.iv) }, key, new Uint8Array(record.ciphertext));
    const parsed = JSON.parse(new TextDecoder().decode(plaintext));
    return Array.isArray(parsed) ? parsed : [];
  } finally {
    database.close();
  }
}

export async function loadSavedAccounts(): Promise<SavedAccount[]> {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    const { payload } = await NativeSavedAccounts.load();
    const accounts = JSON.parse(payload || '[]');
    return Array.isArray(accounts) ? accounts : [];
  }
  return loadBrowserAccounts();
}

export async function storeSavedAccounts(accounts: SavedAccount[]): Promise<void> {
  const payload = JSON.stringify(accounts.slice(0, 30));
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    await NativeSavedAccounts.save({ payload });
    return;
  }
  if (!globalThis.crypto?.subtle || !globalThis.indexedDB) throw new Error('الحفظ الآمن غير مدعوم في هذا المتصفح');
  const database = await openVault();
  try {
    const key = await getBrowserKey(database);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(payload));
    await writeValues(database, [[ACCOUNT_KEY, { iv: Array.from(iv), ciphertext: Array.from(new Uint8Array(ciphertext)) }]]);
  } finally {
    database.close();
  }
}
