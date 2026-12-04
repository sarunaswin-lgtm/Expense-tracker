import dotenv from 'dotenv';
dotenv.config();

import { MongoClient } from 'mongodb';
import { createClient } from '@supabase/supabase-js';
import pkg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const { Pool } = pkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'local_db.json');

function sanitizeMongoUri(rawUri) {
  const trimmed = (rawUri || '').trim();
  const match = trimmed.match(/^(mongodb(?:\+srv)?:\/\/)([^:@/]+):([^@/]+)@(.+)$/);
  if (!match) return trimmed;
  const [, scheme, user, pass, rest] = match;
  // Decode first to avoid double-encoding already-escaped characters, then encodeURIComponent
  const safeUser = encodeURIComponent(decodeURIComponentSafe(user));
  const safePass = encodeURIComponent(decodeURIComponentSafe(pass));
  return `${scheme}${safeUser}:${safePass}@${rest}`;
}

function decodeURIComponentSafe(str) {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

const isProduction = process.env.NODE_ENV === 'production';
const mongoUri = sanitizeMongoUri(process.env.MONGODB_URI || '');
const databaseUrl = (process.env.DATABASE_URL || '').trim();
const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

export const isMongoConfigured = Boolean(mongoUri && !mongoUri.includes('your-mongo'));
export const isPostgresConfigured = Boolean(!isMongoConfigured && databaseUrl && !databaseUrl.includes('your-db'));
export const isSupabaseConfigured = Boolean(
  !isMongoConfigured &&
  !isPostgresConfigured &&
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('your-project')
);

// -------------------------------------------------------------
// MongoDB Atlas Client (Primary Permanent Cloud DB)
// -------------------------------------------------------------
let mongoClient = null;
let mongoDbPromise = null;

async function getMongoDb() {
  if (!isMongoConfigured) return null;
  if (!mongoDbPromise) {
    mongoDbPromise = (async () => {
      mongoClient = new MongoClient(mongoUri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000
      });
      await mongoClient.connect();
      const db = mongoClient.db(process.env.MONGODB_DB_NAME || 'wealthpulse');
      await ensureMongoSeeded(db);
      return db;
    })().catch((err) => {
      mongoDbPromise = null;
      throw err;
    });
  }
  return mongoDbPromise;
}

async function ensureMongoSeeded(db) {
  const profilesCol = db.collection('profiles');
  const existing = await profilesCol.countDocuments();
  if (existing === 0) {
    const demo = buildDemoData();
    await profilesCol.insertOne(demo.profile);
    if (demo.recurring_bills.length) await db.collection('recurring_bills').insertMany(demo.recurring_bills);
    if (demo.transactions.length) await db.collection('transactions').insertMany(demo.transactions);
    if (demo.category_budgets.length) await db.collection('category_budgets').insertMany(demo.category_budgets);
    if (demo.savings_goals.length) await db.collection('savings_goals').insertMany(demo.savings_goals);
    await db.collection('activity_logs').insertOne({
      id: crypto.randomUUID(),
      action_type: 'APP_INITIALIZED',
      entity_type: 'SYSTEM',
      summary: 'Initialized MongoDB Atlas WealthPulse database',
      details: `Seeded ${demo.transactions.length} sample transactions`,
      month_key: new Date().toISOString().slice(0, 7),
      timestamp: new Date().toISOString()
    });
  }
}

function stripMongoId(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return rest;
}

// -------------------------------------------------------------
// PostgreSQL Pool (Neon / Postgres)
// -------------------------------------------------------------
let pgPool = null;
let pgInitPromise = null;
if (isPostgresConfigured) {
  const isLocalPg = databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1');
  pgPool = new Pool({
    connectionString: databaseUrl,
    ssl: isLocalPg ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });
  console.log('✅ PostgreSQL Pool configured (Neon / Postgres)');
}

// -------------------------------------------------------------
// Supabase Client (Legacy Fallback)
// -------------------------------------------------------------
let supabase = null;
let supabaseCooldownUntil = 0;

function isSupabaseAvailable() {
  return Boolean(isSupabaseConfigured && supabase && Date.now() >= supabaseCooldownUntil);
}

function handleSupabaseError(context, error) {
  const msg = error?.message || String(error || 'Unknown error');
  if (msg.includes('fetch failed') || msg.includes('ENOTFOUND') || msg.includes('ETIMEDOUT')) {
    supabaseCooldownUntil = Date.now() + 60_000;
  }
  console.warn(`Supabase ${context} failed:`, msg);
}

if (isSupabaseConfigured) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    console.log('✅ Supabase client initialized');
  } catch (err) {
    console.warn('⚠️ Supabase init error:', err.message);
  }
}

if (isMongoConfigured) {
  console.log('✅ MongoDB Atlas configured as primary persistent database');
} else if (!isPostgresConfigured && !isSupabaseConfigured) {
  console.log('ℹ️ Running in Local Storage Mode (/backend/data/local_db.json)');
}

// -------------------------------------------------------------
// Initial Demo Data
// -------------------------------------------------------------
const DEFAULT_PROFILE_ID = '00000000-0000-0000-0000-000000000001';

function buildDemoData() {
  const now = new Date();
  const isoDate = (daysAgo) => new Date(now.getTime() - daysAgo * 86400000).toISOString().split('T')[0];
  const isoTs = (daysAgo) => new Date(now.getTime() - daysAgo * 86400000).toISOString();

  return {
    profile: {
      id: DEFAULT_PROFILE_ID,
      name: 'Arunaswin S',
      email: 'arunaswin@wealthpulse.app',
      username: 'sarunaswin',
      avatar_url: '',
      phone_number: '+91 98765 43210',
      monthly_salary: 65000,
      currency: 'INR',
      savings_goal_percent: 25,
      created_at: now.toISOString()
    },
    recurring_bills: [
      { id: 'rec-1', title: 'House Rent', amount: 18000, category: 'Bills', due_day_of_month: 5, is_active: true, created_at: now.toISOString() },
      { id: 'rec-2', title: 'Index Fund SIP', amount: 10000, category: 'Investments', due_day_of_month: 10, is_active: true, created_at: now.toISOString() },
      { id: 'rec-3', title: 'Netflix & Spotify', amount: 999, category: 'Entertainment', due_day_of_month: 15, is_active: true, created_at: now.toISOString() },
      { id: 'rec-4', title: 'Broadband WiFi', amount: 850, category: 'Bills', due_day_of_month: 2, is_active: true, created_at: now.toISOString() }
    ],
    transactions: [
      { id: 'tx-1', amount: 65000, category: 'Salary', type: 'income', is_waste: false, payment_method: 'Bank', notes: 'Monthly salary credited', date: isoDate(10), created_at: isoTs(10) },
      { id: 'tx-2', amount: 18000, category: 'Bills', type: 'expense', is_waste: false, payment_method: 'Bank', notes: 'Rent paid to landlord', date: isoDate(6), created_at: isoTs(6) },
      { id: 'tx-3', amount: 3450, category: 'Shopping', type: 'expense', is_waste: true, payment_method: 'Credit Card', notes: 'Midnight sneaker flash sale impulse buy', date: isoDate(5), created_at: isoTs(5) },
      { id: 'tx-4', amount: 1200, category: 'Food', type: 'expense', is_waste: true, payment_method: 'UPI', notes: 'Fancy bubble tea & gourmet brownies', date: isoDate(4), created_at: isoTs(4) },
      { id: 'tx-5', amount: 2800, category: 'Food', type: 'expense', is_waste: false, payment_method: 'UPI', notes: 'Weekly whole foods grocery haul', date: isoDate(3), created_at: isoTs(3) },
      { id: 'tx-6', amount: 650, category: 'Travel', type: 'expense', is_waste: false, payment_method: 'Cash', notes: 'Metro pass recharge', date: isoDate(2), created_at: isoTs(2) },
      { id: 'tx-7', amount: 1850, category: 'Food', type: 'expense', is_waste: true, payment_method: 'UPI', notes: '3 AM post-gaming party burger order', date: isoDate(1), created_at: isoTs(1) },
      { id: 'tx-8', amount: 10000, category: 'Investments', type: 'expense', is_waste: false, payment_method: 'Bank', notes: 'Monthly SIP automated investment', date: isoDate(1), created_at: isoTs(1) }
    ],
    category_budgets: [
      { category: 'Food', monthly_limit: 6000, updated_at: now.toISOString() },
      { category: 'Shopping', monthly_limit: 4000, updated_at: now.toISOString() },
      { category: 'Bills', monthly_limit: 20000, updated_at: now.toISOString() },
      { category: 'Travel', monthly_limit: 2500, updated_at: now.toISOString() }
    ],
    split_debts: [],
    savings_goals: [
      { id: 'goal-1', title: 'Emergency Fund', target_amount: 100000, saved_amount: 35000, target_date: '', created_at: now.toISOString() }
    ],
    activity_logs: []
  };
}

// -------------------------------------------------------------
// PostgreSQL Schema Bootstrap
// -------------------------------------------------------------
async function ensurePgSchema() {
  if (!pgPool) return;
  if (!pgInitPromise) {
    pgInitPromise = (async () => {
      await pgPool.query(`
        CREATE TABLE IF NOT EXISTS profiles (
          id UUID PRIMARY KEY,
          name TEXT NOT NULL DEFAULT 'Arunaswin S',
          email TEXT UNIQUE NOT NULL,
          username VARCHAR(50) DEFAULT 'sarunaswin',
          avatar_url TEXT DEFAULT '',
          phone_number VARCHAR(25) DEFAULT '+91 98765 43210',
          monthly_salary NUMERIC(12, 2) NOT NULL DEFAULT 50000.00,
          currency VARCHAR(10) NOT NULL DEFAULT 'INR',
          savings_goal_percent NUMERIC(5, 2) NOT NULL DEFAULT 25.00,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS transactions (
          id UUID PRIMARY KEY,
          user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
          amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
          category VARCHAR(50) NOT NULL,
          type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
          is_waste BOOLEAN NOT NULL DEFAULT FALSE,
          payment_method VARCHAR(30) NOT NULL DEFAULT 'UPI',
          notes TEXT DEFAULT '',
          date DATE NOT NULL DEFAULT CURRENT_DATE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payment_method VARCHAR(30) NOT NULL DEFAULT 'UPI';
        CREATE TABLE IF NOT EXISTS recurring_bills (
          id UUID PRIMARY KEY,
          user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
          title VARCHAR(100) NOT NULL,
          amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
          category VARCHAR(50) NOT NULL DEFAULT 'Bills',
          due_day_of_month INT NOT NULL CHECK (due_day_of_month BETWEEN 1 AND 31),
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS category_budgets (
          category VARCHAR(50) PRIMARY KEY,
          monthly_limit NUMERIC(12, 2) NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS split_debts (
          id UUID PRIMARY KEY,
          person_name TEXT NOT NULL,
          amount NUMERIC(12, 2) NOT NULL,
          direction VARCHAR(20) NOT NULL,
          notes TEXT DEFAULT '',
          date DATE NOT NULL DEFAULT CURRENT_DATE,
          is_settled BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS savings_goals (
          id UUID PRIMARY KEY,
          title TEXT NOT NULL,
          target_amount NUMERIC(12, 2) NOT NULL,
          saved_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
          target_date TEXT DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS activity_logs (
          id UUID PRIMARY KEY,
          action_type VARCHAR(50) NOT NULL,
          entity_type VARCHAR(30) NOT NULL,
          summary TEXT NOT NULL,
          details TEXT DEFAULT '',
          month_key VARCHAR(10) NOT NULL,
          timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      const { rows } = await pgPool.query('SELECT id FROM profiles LIMIT 1');
      if (rows.length === 0) await seedPgDemoData();
    })().catch((err) => {
      pgInitPromise = null;
      throw err;
    });
  }
  return pgInitPromise;
}

async function seedPgDemoData() {
  const demo = buildDemoData();
  const p = demo.profile;
  await pgPool.query(
    `INSERT INTO profiles (id, name, email, username, avatar_url, phone_number, monthly_salary, currency, savings_goal_percent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING`,
    [p.id, p.name, p.email, p.username, p.avatar_url, p.phone_number, p.monthly_salary, p.currency, p.savings_goal_percent]
  );
  for (const bill of demo.recurring_bills) {
    await pgPool.query(
      `INSERT INTO recurring_bills (id, user_id, title, amount, category, due_day_of_month, is_active) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [crypto.randomUUID(), p.id, bill.title, bill.amount, bill.category, bill.due_day_of_month, bill.is_active]
    );
  }
  for (const tx of demo.transactions) {
    await pgPool.query(
      `INSERT INTO transactions (id, user_id, amount, category, type, is_waste, payment_method, notes, date) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [crypto.randomUUID(), p.id, tx.amount, tx.category, tx.type, tx.is_waste, tx.payment_method, tx.notes, tx.date]
    );
  }
  for (const b of demo.category_budgets) {
    await pgPool.query(
      `INSERT INTO category_budgets (category, monthly_limit) VALUES ($1, $2) ON CONFLICT (category) DO NOTHING`,
      [b.category, b.monthly_limit]
    );
  }
}

function normalizePgTx(row) {
  if (!row) return row;
  const dateStr = row.date instanceof Date ? row.date.toISOString().split('T')[0] : String(row.date || '').slice(0, 10);
  return { ...row, amount: Number(row.amount), date: dateStr };
}
function normalizePgProfile(row) {
  if (!row) return row;
  return { ...row, monthly_salary: Number(row.monthly_salary), savings_goal_percent: Number(row.savings_goal_percent) };
}
function normalizePgBill(row) {
  if (!row) return row;
  return { ...row, amount: Number(row.amount), due_day_of_month: Number(row.due_day_of_month) };
}

// -------------------------------------------------------------
// Local JSON Storage Engine (Dev Fallback)
// -------------------------------------------------------------
function readLocalDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    const fresh = buildDemoData();
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf8'));
    return {
      category_budgets: [],
      split_debts: [],
      savings_goals: [],
      activity_logs: [],
      ...parsed
    };
  } catch (e) {
    return buildDemoData();
  }
}

function writeLocalDb(data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function assertProductionCloudSafe(err, label) {
  if (isProduction) {
    throw new Error(`${label} connection failed in production: ${err.message}`);
  }
}

// -------------------------------------------------------------
// Activity Logger Helper
// -------------------------------------------------------------
export async function recordActivityLog(actionType, entityType, summary, details = '', monthKey = null) {
  const entry = {
    id: crypto.randomUUID(),
    action_type: actionType,
    entity_type: entityType,
    summary,
    details,
    month_key: monthKey || new Date().toISOString().slice(0, 7),
    timestamp: new Date().toISOString()
  };

  if (isMongoConfigured) {
    try {
      const db = await getMongoDb();
      await db.collection('activity_logs').insertOne(entry);
      return entry;
    } catch (err) {
      assertProductionCloudSafe(err, 'MongoDB');
    }
  }
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      await pgPool.query(
        'INSERT INTO activity_logs (id, action_type, entity_type, summary, details, month_key, timestamp) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [entry.id, entry.action_type, entry.entity_type, entry.summary, entry.details, entry.month_key, entry.timestamp]
      );
      return entry;
    } catch (err) {
      assertProductionCloudSafe(err, 'PostgreSQL');
    }
  }

  const db = readLocalDb();
  db.activity_logs = [entry, ...(db.activity_logs || [])].slice(0, 500);
  writeLocalDb(db);
  return entry;
}

export async function getActivityLogs() {
  if (isMongoConfigured) {
    try {
      const db = await getMongoDb();
      const rows = await db.collection('activity_logs').find({}).sort({ timestamp: -1 }).limit(300).toArray();
      return rows.map(stripMongoId);
    } catch (err) {
      assertProductionCloudSafe(err, 'MongoDB');
    }
  }
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const { rows } = await pgPool.query('SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 300');
      return rows;
    } catch (err) {
      assertProductionCloudSafe(err, 'PostgreSQL');
    }
  }
  const db = readLocalDb();
  return db.activity_logs || [];
}

// -------------------------------------------------------------
// Health Check
// -------------------------------------------------------------
export async function checkDbHealth() {
  if (isMongoConfigured) {
    try {
      const db = await getMongoDb();
      await db.command({ ping: 1 });
      return { mode: 'MongoDB Atlas (Permanent Cloud)', connected: true, error: null };
    } catch (err) {
      return { mode: 'MongoDB Atlas (Error)', connected: false, error: err.message };
    }
  }
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      await pgPool.query('SELECT 1');
      return { mode: 'PostgreSQL (Cloud)', connected: true, error: null };
    } catch (err) {
      return { mode: 'PostgreSQL (Fallback to Local)', connected: false, error: err.message };
    }
  }
  if (isSupabaseAvailable()) {
    try {
      const { error } = await supabase.from('profiles').select('id').limit(1);
      if (error) throw new Error(error.message);
      return { mode: 'Supabase PostgreSQL (Cloud)', connected: true, error: null };
    } catch (err) {
      handleSupabaseError('health check', err);
      return { mode: 'Supabase (Fallback to Local)', connected: false, error: err.message };
    }
  } else if (isSupabaseConfigured) {
    return { mode: 'Supabase (Fallback to Local)', connected: false, error: 'Supabase unreachable (cooldown active)' };
  }
  return { mode: 'Local File Persistence', connected: true, error: null };
}

// -------------------------------------------------------------
// Profile
// -------------------------------------------------------------
export async function getProfile() {
  if (isMongoConfigured) {
    try {
      const db = await getMongoDb();
      const doc = await db.collection('profiles').findOne({});
      if (doc) return stripMongoId(doc);
    } catch (err) {
      assertProductionCloudSafe(err, 'MongoDB');
    }
  }
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const { rows } = await pgPool.query('SELECT * FROM profiles LIMIT 1');
      if (rows[0]) return normalizePgProfile(rows[0]);
    } catch (err) {
      assertProductionCloudSafe(err, 'PostgreSQL');
    }
  }
  if (isSupabaseAvailable()) {
    const { data, error } = await supabase.from('profiles').select('*').limit(1).single();
    if (!error && data) return data;
    if (error) handleSupabaseError('getProfile', error);
  }
  return readLocalDb().profile;
}

const PROFILE_ALLOWED_FIELDS = new Set([
  'name', 'email', 'username', 'avatar_url', 'phone_number',
  'monthly_salary', 'currency', 'savings_goal_percent', 'pin_code'
]);

export async function updateProfile(updates) {
  const safeUpdates = Object.fromEntries(
    Object.entries(updates || {}).filter(([k, v]) => PROFILE_ALLOWED_FIELDS.has(k) && v !== undefined)
  );

  if (isMongoConfigured) {
    const db = await getMongoDb();
    const current = await db.collection('profiles').findOne({});
    if (current) {
      await db.collection('profiles').updateOne(
        { _id: current._id },
        { $set: { ...safeUpdates, updated_at: new Date().toISOString() } }
      );
      if (safeUpdates.monthly_salary) {
        await db.collection('transactions').updateMany(
          { category: 'Salary', type: 'income' },
          { $set: { amount: Number(safeUpdates.monthly_salary) } }
        );
      }
      await recordActivityLog('SETTINGS_UPDATED', 'SETTINGS', 'Updated profile / budget settings', Object.keys(safeUpdates).join(', '));
      return stripMongoId(await db.collection('profiles').findOne({ _id: current._id }));
    }
  }

  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const current = await getProfile();
      const keys = Object.keys(safeUpdates).filter(k => k !== 'pin_code');
      if (current?.id && keys.length > 0) {
        const setClauses = keys.map((k, idx) => `${k} = $${idx + 1}`);
        setClauses.push('updated_at = now()');
        const values = keys.map(k => safeUpdates[k]);
        values.push(current.id);
        const { rows } = await pgPool.query(
          `UPDATE profiles SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING *`,
          values
        );
        if (rows[0]) return normalizePgProfile(rows[0]);
      }
    } catch (err) {
      assertProductionCloudSafe(err, 'PostgreSQL');
    }
  }

  const db = readLocalDb();
  db.profile = { ...db.profile, ...safeUpdates, updated_at: new Date().toISOString() };
  if (safeUpdates.monthly_salary) {
    db.transactions = (db.transactions || []).map(t =>
      t.category === 'Salary' && t.type === 'income' ? { ...t, amount: Number(safeUpdates.monthly_salary) } : t
    );
  }
  writeLocalDb(db);
  await recordActivityLog('SETTINGS_UPDATED', 'SETTINGS', 'Updated profile / budget settings', Object.keys(safeUpdates).join(', '));
  return db.profile;
}

// -------------------------------------------------------------
// Transactions
// -------------------------------------------------------------
export async function getTransactions(filterWaste = null) {
  if (isMongoConfigured) {
    try {
      const db = await getMongoDb();
      const query = filterWaste === null ? {} : { is_waste: Boolean(filterWaste) };
      const rows = await db.collection('transactions').find(query).sort({ date: -1, created_at: -1 }).toArray();
      return rows.map(stripMongoId);
    } catch (err) {
      assertProductionCloudSafe(err, 'MongoDB');
    }
  }
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const query = filterWaste === null
        ? 'SELECT * FROM transactions ORDER BY date DESC, created_at DESC'
        : 'SELECT * FROM transactions WHERE is_waste = $1 ORDER BY date DESC, created_at DESC';
      const { rows } = await pgPool.query(query, filterWaste === null ? [] : [Boolean(filterWaste)]);
      return rows.map(normalizePgTx);
    } catch (err) {
      assertProductionCloudSafe(err, 'PostgreSQL');
    }
  }
  if (isSupabaseAvailable()) {
    let query = supabase.from('transactions').select('*').order('date', { ascending: false });
    if (filterWaste !== null) query = query.eq('is_waste', filterWaste);
    const { data, error } = await query;
    if (!error && data) return data;
    if (error) handleSupabaseError('getTransactions', error);
  }
  const db = readLocalDb();
  let list = db.transactions || [];
  if (filterWaste !== null) list = list.filter(t => t.is_waste === Boolean(filterWaste));
  return list.sort((a, b) => new Date(b.date) - new Date(a.date));
}

export async function addTransaction(tx) {
  const newTx = {
    id: tx.id || crypto.randomUUID(),
    amount: Number(tx.amount),
    category: tx.category || 'Other',
    type: tx.type || 'expense',
    is_waste: Boolean(tx.is_waste),
    payment_method: tx.payment_method || 'UPI',
    source_type: tx.source_type || 'MANUAL',
    notes: tx.notes || '',
    date: tx.date || new Date().toISOString().split('T')[0],
    created_at: tx.created_at || new Date().toISOString()
  };

  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('transactions').insertOne({ ...newTx });
    await recordActivityLog(
      newTx.source_type === 'BILL_SCAN' ? 'BILL_SCANNED' : 'TX_ADDED',
      'TRANSACTION',
      `Added ${newTx.type.toUpperCase()}: ${newTx.amount} • ${newTx.category} (${newTx.payment_method})`,
      newTx.notes,
      newTx.date.slice(0, 7)
    );
    return newTx;
  }

  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const profile = await getProfile();
      const { rows } = await pgPool.query(
        `INSERT INTO transactions (id, user_id, amount, category, type, is_waste, payment_method, notes, date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [newTx.id, profile?.id || DEFAULT_PROFILE_ID, newTx.amount, newTx.category, newTx.type, newTx.is_waste, newTx.payment_method, newTx.notes, newTx.date]
      );
      if (rows[0]) {
        await recordActivityLog('TX_ADDED', 'TRANSACTION', `Added ${newTx.type.toUpperCase()}: ${newTx.amount} • ${newTx.category}`, newTx.notes, newTx.date.slice(0, 7));
        return normalizePgTx(rows[0]);
      }
    } catch (err) {
      assertProductionCloudSafe(err, 'PostgreSQL');
    }
  }

  const db = readLocalDb();
  db.transactions.unshift(newTx);
  writeLocalDb(db);
  await recordActivityLog(
    newTx.source_type === 'BILL_SCAN' ? 'BILL_SCANNED' : 'TX_ADDED',
    'TRANSACTION',
    `Added ${newTx.type.toUpperCase()}: ${newTx.amount} • ${newTx.category} (${newTx.payment_method})`,
    newTx.notes,
    newTx.date.slice(0, 7)
  );
  return newTx;
}

export async function bulkImportTransactions(txList, sourceLabel = 'CSV Statement') {
  if (!Array.isArray(txList) || txList.length === 0) return { inserted: 0, skipped: 0 };
  const existing = await getTransactions();
  const existingKeys = new Set(existing.map(t => `${t.date}|${Number(t.amount)}|${t.type}|${(t.notes || '').toLowerCase().slice(0, 30)}`));

  const toInsert = [];
  let skipped = 0;
  for (const raw of txList) {
    const date = raw.date || new Date().toISOString().split('T')[0];
    const amount = Number(raw.amount);
    const type = raw.type === 'income' ? 'income' : 'expense';
    const notes = String(raw.notes || '').trim();
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const key = `${date}|${amount}|${type}|${notes.toLowerCase().slice(0, 30)}`;
    if (existingKeys.has(key)) {
      skipped++;
      continue;
    }
    existingKeys.add(key);
    toInsert.push({
      id: crypto.randomUUID(),
      amount,
      category: raw.category || 'Other',
      type,
      is_waste: Boolean(raw.is_waste),
      payment_method: raw.payment_method || 'Bank',
      source_type: 'STATEMENT_IMPORT',
      notes,
      date,
      created_at: new Date().toISOString()
    });
  }

  if (toInsert.length > 0) {
    if (isMongoConfigured) {
      const db = await getMongoDb();
      await db.collection('transactions').insertMany(toInsert.map(t => ({ ...t })));
    } else if (isPostgresConfigured && pgPool) {
      await ensurePgSchema();
      const profile = await getProfile();
      for (const t of toInsert) {
        await pgPool.query(
          `INSERT INTO transactions (id, user_id, amount, category, type, is_waste, payment_method, notes, date) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [t.id, profile?.id || DEFAULT_PROFILE_ID, t.amount, t.category, t.type, t.is_waste, t.payment_method, t.notes, t.date]
        );
      }
    } else {
      const db = readLocalDb();
      db.transactions = [...toInsert, ...(db.transactions || [])];
      writeLocalDb(db);
    }
    await recordActivityLog(
      'STATEMENT_IMPORTED',
      'TRANSACTION',
      `Imported ${toInsert.length} transactions from ${sourceLabel}`,
      `${skipped} duplicates skipped`,
      toInsert[0].date.slice(0, 7)
    );
  }
  return { inserted: toInsert.length, skipped, data: toInsert };
}

export async function deleteTransaction(id) {
  let deletedTx = null;
  if (isMongoConfigured) {
    const db = await getMongoDb();
    deletedTx = stripMongoId(await db.collection('transactions').findOne({ id }));
    await db.collection('transactions').deleteOne({ id });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    const { rows } = await pgPool.query('SELECT * FROM transactions WHERE id = $1 LIMIT 1', [id]);
    deletedTx = rows[0] ? normalizePgTx(rows[0]) : null;
    await pgPool.query('DELETE FROM transactions WHERE id = $1', [id]);
  } else {
    const db = readLocalDb();
    deletedTx = (db.transactions || []).find(t => t.id === id) || null;
    db.transactions = (db.transactions || []).filter(t => t.id !== id);
    writeLocalDb(db);
  }

  if (deletedTx) {
    await recordActivityLog(
      'TX_DELETED',
      'TRANSACTION',
      `Deleted: ${deletedTx.amount} • ${deletedTx.category}`,
      deletedTx.notes || deletedTx.date,
      deletedTx.date?.slice(0, 7)
    );
  }
  return deletedTx;
}

export async function restoreTransaction(tx) {
  if (!tx || !tx.amount) return null;
  const restored = await addTransaction({ ...tx, source_type: tx.source_type || 'RESTORED' });
  await recordActivityLog('TX_RESTORED', 'TRANSACTION', `Restored (Undo): ${restored.amount} • ${restored.category}`, restored.notes, restored.date.slice(0, 7));
  return restored;
}

// -------------------------------------------------------------
// Recurring Bills
// -------------------------------------------------------------
export async function getRecurringBills() {
  if (isMongoConfigured) {
    try {
      const db = await getMongoDb();
      return (await db.collection('recurring_bills').find({}).sort({ due_day_of_month: 1 }).toArray()).map(stripMongoId);
    } catch (err) {
      assertProductionCloudSafe(err, 'MongoDB');
    }
  }
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const { rows } = await pgPool.query('SELECT * FROM recurring_bills ORDER BY due_day_of_month ASC');
      return rows.map(normalizePgBill);
    } catch (err) {
      assertProductionCloudSafe(err, 'PostgreSQL');
    }
  }
  return readLocalDb().recurring_bills || [];
}

export async function addRecurringBill(bill) {
  const newBill = {
    id: bill.id || crypto.randomUUID(),
    title: bill.title,
    amount: Number(bill.amount),
    category: bill.category || 'Bills',
    due_day_of_month: Number(bill.due_day_of_month) || 1,
    is_active: bill.is_active !== undefined ? Boolean(bill.is_active) : true,
    created_at: new Date().toISOString()
  };

  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('recurring_bills').insertOne({ ...newBill });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    const profile = await getProfile();
    await pgPool.query(
      `INSERT INTO recurring_bills (id, user_id, title, amount, category, due_day_of_month, is_active) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [newBill.id, profile?.id || DEFAULT_PROFILE_ID, newBill.title, newBill.amount, newBill.category, newBill.due_day_of_month, newBill.is_active]
    );
  } else {
    const db = readLocalDb();
    db.recurring_bills.push(newBill);
    writeLocalDb(db);
  }
  await recordActivityLog('RECURRING_ADDED', 'RECURRING', `Added Fixed Bill: ${newBill.title} (${newBill.amount}/mo)`);
  return newBill;
}

export async function toggleRecurringBill(id, isActive) {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('recurring_bills').updateOne({ id }, { $set: { is_active: Boolean(isActive) } });
    return stripMongoId(await db.collection('recurring_bills').findOne({ id }));
  }
  if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    const { rows } = await pgPool.query('UPDATE recurring_bills SET is_active = $1 WHERE id = $2 RETURNING *', [Boolean(isActive), id]);
    return rows[0] ? normalizePgBill(rows[0]) : null;
  }
  const db = readLocalDb();
  const item = db.recurring_bills.find(b => b.id === id);
  if (item) {
    item.is_active = isActive;
    writeLocalDb(db);
  }
  return item;
}

export async function deleteRecurringBill(id) {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('recurring_bills').deleteOne({ id });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    await pgPool.query('DELETE FROM recurring_bills WHERE id = $1', [id]);
  } else {
    const db = readLocalDb();
    db.recurring_bills = (db.recurring_bills || []).filter(b => b.id !== id);
    writeLocalDb(db);
  }
  await recordActivityLog('RECURRING_DELETED', 'RECURRING', 'Deleted Fixed Bill', id);
  return true;
}

// -------------------------------------------------------------
// Category Budgets, Split Debts, Savings Goals
// -------------------------------------------------------------
export async function getCategoryBudgets() {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    return (await db.collection('category_budgets').find({}).toArray()).map(stripMongoId);
  }
  if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    const { rows } = await pgPool.query('SELECT * FROM category_budgets ORDER BY category ASC');
    return rows.map(r => ({ ...r, monthly_limit: Number(r.monthly_limit) }));
  }
  return readLocalDb().category_budgets || [];
}

export async function upsertCategoryBudget(category, monthlyLimit) {
  const entry = { category, monthly_limit: Number(monthlyLimit), updated_at: new Date().toISOString() };
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('category_budgets').updateOne({ category }, { $set: entry }, { upsert: true });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    await pgPool.query(
      `INSERT INTO category_budgets (category, monthly_limit, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (category) DO UPDATE SET monthly_limit = EXCLUDED.monthly_limit, updated_at = now()`,
      [category, entry.monthly_limit]
    );
  } else {
    const db = readLocalDb();
    db.category_budgets = (db.category_budgets || []).filter(b => b.category !== category);
    db.category_budgets.push(entry);
    writeLocalDb(db);
  }
  await recordActivityLog('BUDGET_UPDATED', 'BUDGET', `Set ${category} budget: ${entry.monthly_limit}/mo`);
  return entry;
}

export async function getSplitDebts() {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    return (await db.collection('split_debts').find({}).sort({ is_settled: 1, created_at: -1 }).toArray()).map(stripMongoId);
  }
  if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    const { rows } = await pgPool.query('SELECT * FROM split_debts ORDER BY is_settled ASC, created_at DESC');
    return rows.map(r => ({ ...r, amount: Number(r.amount) }));
  }
  return readLocalDb().split_debts || [];
}

export async function addSplitDebt(item) {
  const doc = {
    id: crypto.randomUUID(),
    person_name: item.person_name,
    amount: Number(item.amount),
    direction: item.direction === 'I_OWE' ? 'I_OWE' : 'OWED_TO_ME',
    notes: item.notes || '',
    date: item.date || new Date().toISOString().split('T')[0],
    is_settled: false,
    created_at: new Date().toISOString()
  };
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('split_debts').insertOne({ ...doc });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    await pgPool.query(
      `INSERT INTO split_debts (id, person_name, amount, direction, notes, date, is_settled) VALUES ($1, $2, $3, $4, $5, $6, false)`,
      [doc.id, doc.person_name, doc.amount, doc.direction, doc.notes, doc.date]
    );
  } else {
    const db = readLocalDb();
    db.split_debts = [doc, ...(db.split_debts || [])];
    writeLocalDb(db);
  }
  await recordActivityLog('SPLIT_ADDED', 'SPLIT', `Split with ${doc.person_name}: ${doc.amount}`, doc.notes);
  return doc;
}

export async function settleSplitDebt(id) {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('split_debts').updateOne({ id }, { $set: { is_settled: true, settled_at: new Date().toISOString() } });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    await pgPool.query('UPDATE split_debts SET is_settled = true WHERE id = $1', [id]);
  } else {
    const db = readLocalDb();
    const found = (db.split_debts || []).find(s => s.id === id);
    if (found) found.is_settled = true;
    writeLocalDb(db);
  }
  await recordActivityLog('SPLIT_SETTLED', 'SPLIT', 'Settled split entry', id);
  return true;
}

export async function deleteSplitDebt(id) {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('split_debts').deleteOne({ id });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    await pgPool.query('DELETE FROM split_debts WHERE id = $1', [id]);
  } else {
    const db = readLocalDb();
    db.split_debts = (db.split_debts || []).filter(s => s.id !== id);
    writeLocalDb(db);
  }
  return true;
}

export async function getSavingsGoals() {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    return (await db.collection('savings_goals').find({}).sort({ created_at: -1 }).toArray()).map(stripMongoId);
  }
  if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    const { rows } = await pgPool.query('SELECT * FROM savings_goals ORDER BY created_at DESC');
    return rows.map(r => ({ ...r, target_amount: Number(r.target_amount), saved_amount: Number(r.saved_amount) }));
  }
  return readLocalDb().savings_goals || [];
}

export async function addSavingsGoal(goal) {
  const doc = {
    id: crypto.randomUUID(),
    title: goal.title,
    target_amount: Number(goal.target_amount),
    saved_amount: Number(goal.saved_amount || 0),
    target_date: goal.target_date || '',
    created_at: new Date().toISOString()
  };
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('savings_goals').insertOne({ ...doc });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    await pgPool.query(
      `INSERT INTO savings_goals (id, title, target_amount, saved_amount, target_date) VALUES ($1, $2, $3, $4, $5)`,
      [doc.id, doc.title, doc.target_amount, doc.saved_amount, doc.target_date]
    );
  } else {
    const db = readLocalDb();
    db.savings_goals = [doc, ...(db.savings_goals || [])];
    writeLocalDb(db);
  }
  await recordActivityLog('GOAL_CREATED', 'GOAL', `Created Savings Goal: ${doc.title} (${doc.target_amount})`);
  return doc;
}

export async function contributeToGoal(id, addAmount) {
  const delta = Number(addAmount);
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('savings_goals').updateOne({ id }, { $inc: { saved_amount: delta } });
    const updated = stripMongoId(await db.collection('savings_goals').findOne({ id }));
    await recordActivityLog('GOAL_FUNDED', 'GOAL', `Added ${delta} to ${updated?.title || 'Goal'}`);
    return updated;
  }
  if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    const { rows } = await pgPool.query(
      'UPDATE savings_goals SET saved_amount = saved_amount + $1 WHERE id = $2 RETURNING *',
      [delta, id]
    );
    await recordActivityLog('GOAL_FUNDED', 'GOAL', `Added ${delta} to goal`);
    return rows[0];
  }
  const db = readLocalDb();
  const found = (db.savings_goals || []).find(g => g.id === id);
  if (found) found.saved_amount = Number(found.saved_amount || 0) + delta;
  writeLocalDb(db);
  await recordActivityLog('GOAL_FUNDED', 'GOAL', `Added ${delta} to ${found?.title || 'Goal'}`);
  return found;
}

export async function deleteSavingsGoal(id) {
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('savings_goals').deleteOne({ id });
  } else if (isPostgresConfigured && pgPool) {
    await ensurePgSchema();
    await pgPool.query('DELETE FROM savings_goals WHERE id = $1', [id]);
  } else {
    const db = readLocalDb();
    db.savings_goals = (db.savings_goals || []).filter(g => g.id !== id);
    writeLocalDb(db);
  }
  return true;
}

export async function resetToDemoData() {
  const demo = buildDemoData();
  if (isMongoConfigured) {
    const db = await getMongoDb();
    await db.collection('transactions').deleteMany({});
    await db.collection('recurring_bills').deleteMany({});
    await db.collection('transactions').insertMany(demo.transactions);
    await db.collection('recurring_bills').insertMany(demo.recurring_bills);
    await recordActivityLog('DEMO_RESET', 'SYSTEM', 'Reset transactions & bills to demo data');
    return demo;
  }
  writeLocalDb(demo);
  await recordActivityLog('DEMO_RESET', 'SYSTEM', 'Reset transactions & bills to demo data');
  return demo;
}
