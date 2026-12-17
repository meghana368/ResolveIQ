import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { MongoClient, type Db } from 'mongodb';
import type { Incident, PostMortem, Runbook } from '../shared/types';

interface LocalStoreSchema {
  incidents: Incident[];
  runbooks: Runbook[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'resolveiq-store.json');

let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;
let lastAttemptedUri: string | null = null;
let mongoConnectionError: string | null = null;

function cleanEnvValue(raw?: string): string {
  let val = (raw ?? '').trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function normalizeMongoUri(raw?: string): {
  uri: string | null;
  invalidReason?: string;
} {
  let val = cleanEnvValue(raw);
  if (val.startsWith('MONGODB_URI=')) {
    val = cleanEnvValue(val.slice('MONGODB_URI='.length));
  }
  if (!val || val === 'MY_MONGODB_URI') {
    return { uri: null };
  }
  if (!val.startsWith('mongodb://') && !val.startsWith('mongodb+srv://')) {
    return {
      uri: null,
      invalidReason:
        'MONGODB_URI must start with "mongodb://" or "mongodb+srv://". Falling back to server-side JSON persistence.',
    };
  }
  return { uri: val };
}

async function getMongoDb(): Promise<Db | null> {
  const { uri, invalidReason } = normalizeMongoUri(process.env.MONGODB_URI);
  if (!uri) {
    if (invalidReason) {
      mongoConnectionError = invalidReason;
    }
    return null;
  }

  if (mongoDb && lastAttemptedUri === uri) {
    return mongoDb;
  }

  if (lastAttemptedUri === uri && mongoConnectionError) {
    return null;
  }

  lastAttemptedUri = uri;
  try {
    mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 4000 });
    await mongoClient.connect();
    const dbName = cleanEnvValue(process.env.MONGODB_DB_NAME) || 'resolveiq';
    mongoDb = mongoClient.db(dbName);
    await mongoDb.command({ ping: 1 });
    mongoConnectionError = null;
    return mongoDb;
  } catch (err) {
    mongoConnectionError = err instanceof Error ? err.message : 'Failed to connect to MongoDB';
    console.warn('[ResolveIQ Storage] MongoDB unavailable, using server JSON store:', mongoConnectionError);
    mongoClient = null;
    mongoDb = null;
    return null;
  }
}

let localStoreLock: Promise<unknown> = Promise.resolve();

function withLocalStoreLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = localStoreLock.then(fn, fn);
  localStoreLock = next.catch(() => {});
  return next;
}

async function readLocalStore(): Promise<LocalStoreSchema> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalStoreSchema>;
    return {
      incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [],
      runbooks: Array.isArray(parsed.runbooks) ? parsed.runbooks : [],
    };
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      const initial: LocalStoreSchema = { incidents: [], runbooks: [] };
      await writeLocalStore(initial);
      return initial;
    }
    throw err;
  }
}

async function writeLocalStore(data: LocalStoreSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempFile = `${STORE_FILE}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tempFile, STORE_FILE);
}

export async function getStorageStatus(): Promise<{
  provider: 'mongodb' | 'local_file';
  connected: boolean;
  message: string;
}> {
  const { uri, invalidReason } = normalizeMongoUri(process.env.MONGODB_URI);
  if (!uri) {
    if (invalidReason) {
      return {
        provider: 'local_file',
        connected: false,
        message: invalidReason,
      };
    }
    return {
      provider: 'local_file',
      connected: true,
      message: 'Using server-side JSON persistence (./data/resolveiq-store.json). Set MONGODB_URI to use MongoDB.',
    };
  }
  const db = await getMongoDb();
  if (db) {
    return {
      provider: 'mongodb',
      connected: true,
      message: `Connected to MongoDB database "${db.databaseName}".`,
    };
  }
  return {
    provider: 'local_file',
    connected: false,
    message: `MongoDB connection error (${mongoConnectionError ?? 'unknown error'}). Using server-side JSON persistence fallback.`,
  };
}

export async function listIncidents(): Promise<Incident[]> {
  const db = await getMongoDb();
  if (db) {
    const docs = await db
      .collection<Incident>('incidents')
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    return docs;
  }
  return withLocalStoreLock(async () => {
    const store = await readLocalStore();
    return [...store.incidents].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}

export async function getIncidentById(id: string): Promise<Incident | null> {
  const safeId = String(id);
  const db = await getMongoDb();
  if (db) {
    const doc = await db
      .collection<Incident>('incidents')
      .findOne({ id: safeId }, { projection: { _id: 0 } });
    return doc ?? null;
  }
  return withLocalStoreLock(async () => {
    const store = await readLocalStore();
    return store.incidents.find((item) => item.id === safeId) ?? null;
  });
}

export async function saveIncident(incident: Incident): Promise<Incident> {
  const db = await getMongoDb();
  if (db) {
    await db
      .collection<Incident>('incidents')
      .updateOne({ id: String(incident.id) }, { $set: incident }, { upsert: true });
    return incident;
  }
  return withLocalStoreLock(async () => {
    const store = await readLocalStore();
    const idx = store.incidents.findIndex((item) => item.id === incident.id);
    if (idx >= 0) {
      store.incidents[idx] = incident;
    } else {
      store.incidents.unshift(incident);
    }
    await writeLocalStore(store);
    return incident;
  });
}

export async function listPostMortems(): Promise<PostMortem[]> {
  const incidents = await listIncidents();
  return incidents
    .filter((inc): inc is Incident & { postMortem: PostMortem } => Boolean(inc.postMortem))
    .map((inc) => inc.postMortem)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listRunbooks(): Promise<Runbook[]> {
  const db = await getMongoDb();
  if (db) {
    const docs = await db
      .collection<Runbook>('runbooks')
      .find({}, { projection: { _id: 0 } })
      .sort({ updatedAt: -1 })
      .toArray();
    return docs;
  }
  return withLocalStoreLock(async () => {
    const store = await readLocalStore();
    return [...store.runbooks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  });
}

export async function getRunbookById(id: string): Promise<Runbook | null> {
  const safeId = String(id);
  const db = await getMongoDb();
  if (db) {
    const doc = await db
      .collection<Runbook>('runbooks')
      .findOne({ id: safeId }, { projection: { _id: 0 } });
    return doc ?? null;
  }
  return withLocalStoreLock(async () => {
    const store = await readLocalStore();
    return store.runbooks.find((item) => item.id === safeId) ?? null;
  });
}

export async function saveRunbook(runbook: Runbook): Promise<Runbook> {
  const db = await getMongoDb();
  if (db) {
    await db
      .collection<Runbook>('runbooks')
      .updateOne({ id: String(runbook.id) }, { $set: runbook }, { upsert: true });
    return runbook;
  }
  return withLocalStoreLock(async () => {
    const store = await readLocalStore();
    const idx = store.runbooks.findIndex((item) => item.id === runbook.id);
    if (idx >= 0) {
      store.runbooks[idx] = runbook;
    } else {
      store.runbooks.unshift(runbook);
    }
    await writeLocalStore(store);
    return runbook;
  });
}

export async function deleteRunbook(id: string): Promise<boolean> {
  const safeId = String(id);
  const db = await getMongoDb();
  if (db) {
    const result = await db.collection<Runbook>('runbooks').deleteOne({ id: safeId });
    return result.deletedCount > 0;
  }
  return withLocalStoreLock(async () => {
    const store = await readLocalStore();
    const before = store.runbooks.length;
    store.runbooks = store.runbooks.filter((item) => item.id !== safeId);
    if (store.runbooks.length === before) {
      return false;
    }
    await writeLocalStore(store);
    return true;
  });
}
