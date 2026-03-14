import { openDB, IDBPDatabase } from 'idb';

const DB_NAME = 'arogyamantra-offline';
const DB_VERSION = 1;

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  mobile?: string;
  village: string;
  healthWorkerUid: string;
  createdAt: string;
}

export interface SyncItem {
  id: string;
  type: 'symptom-check' | 'registration';
  data: any;
  timestamp: string;
}

export interface Remedy {
  id: string;
  name: string;
  description: string;
  usage: string;
  category: string;
}

export interface SymptomData {
  id: string;
  symptom: string;
  possibleCauses: string[];
  recommendations: string[];
}

export interface Guidance {
  id: string;
  title: string;
  content: string;
  category: string;
}

let dbPromise: Promise<IDBPDatabase>;

const getDB = () => {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('patients')) {
          db.createObjectStore('patients', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('syncQueue')) {
          db.createObjectStore('syncQueue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('guidance')) {
          db.createObjectStore('guidance', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('remedies')) {
          db.createObjectStore('remedies', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('symptomData')) {
          db.createObjectStore('symptomData', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
};

export const offlineService = {
  // Patient operations
  async savePatient(patient: Patient) {
    const db = await getDB();
    await db.put('patients', patient);
  },

  async getPatients() {
    const db = await getDB();
    return db.getAll('patients');
  },

  // Sync Queue operations
  async addToSyncQueue(item: Omit<SyncItem, 'id'>) {
    const db = await getDB();
    const id = crypto.randomUUID();
    await db.put('syncQueue', { ...item, id });
    return id;
  },

  async getSyncQueue() {
    const db = await getDB();
    return db.getAll('syncQueue');
  },

  async removeFromSyncQueue(id: string) {
    const db = await getDB();
    await db.delete('syncQueue', id);
  },

  // Guidance operations
  async saveGuidance(guidance: Guidance[]) {
    const db = await getDB();
    const tx = db.transaction('guidance', 'readwrite');
    for (const item of guidance) {
      await tx.store.put(item);
    }
    await tx.done;
  },

  async getGuidance() {
    const db = await getDB();
    return db.getAll('guidance');
  },

  // Remedies operations
  async saveRemedies(remedies: Remedy[]) {
    const db = await getDB();
    const tx = db.transaction('remedies', 'readwrite');
    for (const item of remedies) {
      await tx.store.put(item);
    }
    await tx.done;
  },

  async getRemedies() {
    const db = await getDB();
    return db.getAll('remedies');
  },

  // Symptom Data operations
  async saveSymptomData(data: SymptomData[]) {
    const db = await getDB();
    const tx = db.transaction('symptomData', 'readwrite');
    for (const item of data) {
      await tx.store.put(item);
    }
    await tx.done;
  },

  async getSymptomData() {
    const db = await getDB();
    return db.getAll('symptomData');
  },

  async clearAll() {
    const db = await getDB();
    await db.clear('guidance');
    await db.clear('remedies');
    await db.clear('symptomData');
  }
};
