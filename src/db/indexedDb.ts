import {
  ApiKeyRecord,
  AppSettings,
  AttachmentMeta,
  AuditLogEntry,
  BackupPayload,
  CrimeType,
  DemoUser,
  DiligenceEntry,
  Occurrence,
  OperationalEntity,
  PoliceStation,
  SyncQueueItem,
  WebhookConfig,
  WebhookDeliveryLog,
} from '../types';
import { generateSeedData } from '../data/seedData';

const DB_NAME = 'policia_maputo_poc';
const DB_VERSION = 1;

export type StoreName =
  | 'occurrences'
  | 'diligences'
  | 'attachments'
  | 'entities'
  | 'auditLogs'
  | 'crimeTypes'
  | 'stations'
  | 'users'
  | 'webhooks'
  | 'webhookLogs'
  | 'apiKeys'
  | 'settings'
  | 'syncQueue';

const ALL_STORES: StoreName[] = [
  'occurrences',
  'diligences',
  'attachments',
  'entities',
  'auditLogs',
  'crimeTypes',
  'stations',
  'users',
  'webhooks',
  'webhookLogs',
  'apiKeys',
  'settings',
  'syncQueue',
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB não disponível neste navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const storeName of ALL_STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro ao abrir IndexedDB.'));
  });
  return dbPromise;
}

export async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

export async function putInStore<T extends { id: string }>(storeName: StoreName, item: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function putManyInStore<T extends { id: string }>(storeName: StoreName, items: T[]): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearStore(storeName: StoreName): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface HydratedState {
  occurrences: Occurrence[];
  diligences: DiligenceEntry[];
  attachments: AttachmentMeta[];
  entities: OperationalEntity[];
  auditLogs: AuditLogEntry[];
  crimeTypes: CrimeType[];
  stations: PoliceStation[];
  users: DemoUser[];
  webhooks: WebhookConfig[];
  webhookLogs: WebhookDeliveryLog[];
  apiKeys: ApiKeyRecord[];
  settings: AppSettings;
  syncQueue: SyncQueueItem[];
}

export async function seedDatabase(): Promise<HydratedState> {
  const bundle = generateSeedData();
  await Promise.all(ALL_STORES.map((s) => clearStore(s)));
  await Promise.all([
    putManyInStore('occurrences', bundle.occurrences),
    putManyInStore('diligences', bundle.diligences),
    putManyInStore('attachments', bundle.attachments),
    putManyInStore('entities', bundle.entities),
    putManyInStore('auditLogs', bundle.auditLogs),
    putManyInStore('crimeTypes', bundle.crimeTypes),
    putManyInStore('stations', bundle.stations),
    putManyInStore('users', bundle.users),
    putManyInStore('webhooks', bundle.webhooks),
    putManyInStore('webhookLogs', bundle.webhookLogs),
    putManyInStore('apiKeys', bundle.apiKeys),
    putInStore('settings', bundle.settings),
  ]);
  return { ...bundle, syncQueue: [] };
}

export async function hydrateDatabase(): Promise<HydratedState> {
  const existingOccurrences = await getAllFromStore<Occurrence>('occurrences');
  const existingSettings = await getAllFromStore<AppSettings>('settings');
  if (existingOccurrences.length === 0 || existingSettings.length === 0) {
    return seedDatabase();
  }

  const [
    diligences,
    attachments,
    entities,
    auditLogs,
    crimeTypes,
    stations,
    users,
    webhooks,
    webhookLogs,
    apiKeys,
    syncQueue,
  ] = await Promise.all([
    getAllFromStore<DiligenceEntry>('diligences'),
    getAllFromStore<AttachmentMeta>('attachments'),
    getAllFromStore<OperationalEntity>('entities'),
    getAllFromStore<AuditLogEntry>('auditLogs'),
    getAllFromStore<CrimeType>('crimeTypes'),
    getAllFromStore<PoliceStation>('stations'),
    getAllFromStore<DemoUser>('users'),
    getAllFromStore<WebhookConfig>('webhooks'),
    getAllFromStore<WebhookDeliveryLog>('webhookLogs'),
    getAllFromStore<ApiKeyRecord>('apiKeys'),
    getAllFromStore<SyncQueueItem>('syncQueue'),
  ]);

  existingOccurrences.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  auditLogs.sort((a, b) => a.sequence - b.sequence);
  diligences.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  webhookLogs.sort((a, b) => new Date(b.deliveredAt).getTime() - new Date(a.deliveredAt).getTime());

  return {
    occurrences: existingOccurrences,
    diligences,
    attachments,
    entities,
    auditLogs,
    crimeTypes,
    stations,
    users,
    webhooks,
    webhookLogs,
    apiKeys,
    settings: existingSettings[0],
    syncQueue,
  };
}

export async function exportBackupJson(): Promise<BackupPayload> {
  const state = await hydrateDatabase();
  return {
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    occurrences: state.occurrences,
    diligences: state.diligences,
    attachments: state.attachments,
    entities: state.entities,
    auditLogs: state.auditLogs,
    crimeTypes: state.crimeTypes,
    stations: state.stations,
    users: state.users,
    webhooks: state.webhooks,
    webhookLogs: state.webhookLogs,
    apiKeys: state.apiKeys,
    settings: state.settings,
  };
}

export async function importBackupJson(payload: BackupPayload): Promise<HydratedState> {
  if (!payload || !Array.isArray(payload.occurrences) || !payload.settings) {
    throw new Error('Ficheiro de backup JSON inválido ou incompleto.');
  }
  await Promise.all(ALL_STORES.map((s) => clearStore(s)));
  await Promise.all([
    putManyInStore('occurrences', payload.occurrences),
    putManyInStore('diligences', payload.diligences ?? []),
    putManyInStore('attachments', payload.attachments ?? []),
    putManyInStore('entities', payload.entities ?? []),
    putManyInStore('auditLogs', payload.auditLogs ?? []),
    putManyInStore('crimeTypes', payload.crimeTypes ?? []),
    putManyInStore('stations', payload.stations ?? []),
    putManyInStore('users', payload.users ?? []),
    putManyInStore('webhooks', payload.webhooks ?? []),
    putManyInStore('webhookLogs', payload.webhookLogs ?? []),
    putManyInStore('apiKeys', payload.apiKeys ?? []),
    putInStore('settings', payload.settings),
  ]);
  return hydrateDatabase();
}
