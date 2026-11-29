import dotenv from 'dotenv';
dotenv.config();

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

const databaseUrl = (process.env.DATABASE_URL || '').trim();
const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

export const isPostgresConfigured = Boolean(
  databaseUrl && !databaseUrl.includes('your-db')
);

export const isSupabaseConfigured = Boolean(
  !isPostgresConfigured &&
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('your-project')
);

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
    console.warn('⚠️ Supabase init error, falling back to local persistent store:', err.message);
  }
}

if (!isPostgresConfigured && !isSupabaseConfigured) {
  console.log('ℹ️ Running in Local Storage Mode. Data persists in /backend/data/local_db.json');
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
      { id: 'tx-1', amount: 65000, category: 'Salary', type: 'income', is_waste: false, notes: 'Monthly salary credited', date: isoDate(10), created_at: isoTs(10) },
      { id: 'tx-2', amount: 18000, category: 'Bills', type: 'expense', is_waste: false, notes: 'Rent paid to landlord', date: isoDate(6), created_at: isoTs(6) },
      { id: 'tx-3', amount: 3450, category: 'Shopping', type: 'expense', is_waste: true, notes: 'Midnight sneaker flash sale impulse buy', date: isoDate(5), created_at: isoTs(5) },
      { id: 'tx-4', amount: 1200, category: 'Food', type: 'expense', is_waste: true, notes: 'Fancy bubble tea & gourmet brownies', date: isoDate(4), created_at: isoTs(4) },
      { id: 'tx-5', amount: 2800, category: 'Food', type: 'expense', is_waste: false, notes: 'Weekly whole foods grocery haul', date: isoDate(3), created_at: isoTs(3) },
      { id: 'tx-6', amount: 650, category: 'Travel', type: 'expense', is_waste: false, notes: 'Metro pass recharge', date: isoDate(2), created_at: isoTs(2) },
      { id: 'tx-7', amount: 1850, category: 'Food', type: 'expense', is_waste: true, notes: '3 AM post-gaming party burger order', date: isoDate(1), created_at: isoTs(1) },
      { id: 'tx-8', amount: 10000, category: 'Investments', type: 'expense', is_waste: false, notes: 'Monthly SIP automated investment', date: isoDate(1), created_at: isoTs(1) }
    ]
  };
}

// -------------------------------------------------------------
// PostgreSQL Schema Bootstrap (Neon / Postgres)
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
          notes TEXT DEFAULT '',
          date DATE NOT NULL DEFAULT CURRENT_DATE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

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
      `);

      const { rows } = await pgPool.query('SELECT id FROM profiles LIMIT 1');
      if (rows.length === 0) {
        await seedPgDemoData();
      }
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
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO UPDATE SET monthly_salary = EXCLUDED.monthly_salary`,
    [p.id, p.name, p.email, p.username, p.avatar_url, p.phone_number, p.monthly_salary, p.currency, p.savings_goal_percent]
  );

  for (const bill of demo.recurring_bills) {
    await pgPool.query(
      `INSERT INTO recurring_bills (id, user_id, title, amount, category, due_day_of_month, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [crypto.randomUUID(), p.id, bill.title, bill.amount, bill.category, bill.due_day_of_month, bill.is_active]
    );
  }

  for (const tx of demo.transactions) {
    await pgPool.query(
      `INSERT INTO transactions (id, user_id, amount, category, type, is_waste, notes, date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [crypto.randomUUID(), p.id, tx.amount, tx.category, tx.type, tx.is_waste, tx.notes, tx.date]
    );
  }
}

function normalizePgTx(row) {
  if (!row) return row;
  const dateStr = row.date instanceof Date
    ? row.date.toISOString().split('T')[0]
    : String(row.date || '').slice(0, 10);
  return {
    ...row,
    amount: Number(row.amount),
    date: dateStr
  };
}

function normalizePgProfile(row) {
  if (!row) return row;
  return {
    ...row,
    monthly_salary: Number(row.monthly_salary),
    savings_goal_percent: Number(row.savings_goal_percent)
  };
}

function normalizePgBill(row) {
  if (!row) return row;
  return {
    ...row,
    amount: Number(row.amount),
    due_day_of_month: Number(row.due_day_of_month)
  };
}

// -------------------------------------------------------------
// Local JSON Storage Engine (Fallback for zero-friction local run)
// -------------------------------------------------------------
function readLocalDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    const fresh = buildDemoData();
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  }
  try {
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return buildDemoData();
  }
}

function writeLocalDb(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

// -------------------------------------------------------------
// Health Check (Also keeps Render / Neon / Supabase awake!)
// -------------------------------------------------------------
export async function checkDbHealth() {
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
// Unified Database Interface
// -------------------------------------------------------------
export async function getProfile() {
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const { rows } = await pgPool.query('SELECT * FROM profiles LIMIT 1');
      if (rows[0]) return normalizePgProfile(rows[0]);
    } catch (err) {
      console.error('Postgres getProfile error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const { data, error } = await supabase.from('profiles').select('*').limit(1).single();
    if (!error && data) return data;
    if (error) handleSupabaseError('getProfile', error);
  }

  const db = readLocalDb();
  return db.profile;
}

const PROFILE_ALLOWED_FIELDS = new Set([
  'name', 'email', 'username', 'avatar_url', 'phone_number',
  'monthly_salary', 'currency', 'savings_goal_percent'
]);

export async function updateProfile(updates) {
  const safeUpdates = Object.fromEntries(
    Object.entries(updates || {}).filter(([k, v]) => PROFILE_ALLOWED_FIELDS.has(k) && v !== undefined)
  );

  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const current = await getProfile();
      const keys = Object.keys(safeUpdates);
      if (current?.id && keys.length > 0) {
        const setClauses = keys.map((k, idx) => `${k} = $${idx + 1}`);
        setClauses.push(`updated_at = now()`);
        const values = keys.map(k => safeUpdates[k]);
        values.push(current.id);

        const { rows } = await pgPool.query(
          `UPDATE profiles SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING *`,
          values
        );

        if (safeUpdates.monthly_salary) {
          await pgPool.query(
            `UPDATE transactions SET amount = $1 WHERE category = 'Salary' AND type = 'income'`,
            [Number(safeUpdates.monthly_salary)]
          );
        }

        if (rows[0]) return normalizePgProfile(rows[0]);
      }
    } catch (err) {
      console.error('Postgres updateProfile error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const current = await getProfile();
    if (current && current.id) {
      const { data, error } = await supabase
        .from('profiles')
        .update(safeUpdates)
        .eq('id', current.id)
        .select()
        .single();

      if (safeUpdates.monthly_salary) {
        await supabase
          .from('transactions')
          .update({ amount: Number(safeUpdates.monthly_salary) })
          .eq('category', 'Salary')
          .eq('type', 'income');
      }

      if (!error && data) return data;
      if (error) handleSupabaseError('updateProfile', error);
    }
  }

  const db = readLocalDb();
  db.profile = { ...db.profile, ...safeUpdates, updated_at: new Date().toISOString() };
  if (safeUpdates.monthly_salary) {
    db.transactions = (db.transactions || []).map(t => {
      if (t.category === 'Salary' && t.type === 'income') {
        return { ...t, amount: Number(safeUpdates.monthly_salary) };
      }
      return t;
    });
  }
  writeLocalDb(db);
  return db.profile;
}

export async function getTransactions(filterWaste = null) {
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const query = filterWaste === null
        ? 'SELECT * FROM transactions ORDER BY date DESC, created_at DESC'
        : 'SELECT * FROM transactions WHERE is_waste = $1 ORDER BY date DESC, created_at DESC';
      const params = filterWaste === null ? [] : [Boolean(filterWaste)];
      const { rows } = await pgPool.query(query, params);
      return rows.map(normalizePgTx);
    } catch (err) {
      console.error('Postgres getTransactions error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    let query = supabase.from('transactions').select('*').order('date', { ascending: false });
    if (filterWaste !== null) {
      query = query.eq('is_waste', filterWaste);
    }
    const { data, error } = await query;
    if (!error && data) return data;
    if (error) handleSupabaseError('getTransactions', error);
  }

  const db = readLocalDb();
  let list = db.transactions || [];
  if (filterWaste !== null) {
    list = list.filter(t => t.is_waste === Boolean(filterWaste));
  }
  return list.sort((a, b) => new Date(b.date) - new Date(a.date));
}

export async function addTransaction(tx) {
  const newTx = {
    id: tx.id || crypto.randomUUID(),
    amount: Number(tx.amount),
    category: tx.category || 'Other',
    type: tx.type || 'expense',
    is_waste: Boolean(tx.is_waste),
    notes: tx.notes || '',
    date: tx.date || new Date().toISOString().split('T')[0],
    created_at: new Date().toISOString()
  };

  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const profile = await getProfile();
      const { rows } = await pgPool.query(
        `INSERT INTO transactions (id, user_id, amount, category, type, is_waste, notes, date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [newTx.id, profile?.id || DEFAULT_PROFILE_ID, newTx.amount, newTx.category, newTx.type, newTx.is_waste, newTx.notes, newTx.date]
      );
      if (rows[0]) return normalizePgTx(rows[0]);
    } catch (err) {
      console.error('Postgres addTransaction error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const profile = await getProfile();
    const { data, error } = await supabase
      .from('transactions')
      .insert([{ ...newTx, user_id: profile?.id }])
      .select()
      .single();
    if (!error && data) return data;
    if (error) handleSupabaseError('addTransaction', error);
  }

  const db = readLocalDb();
  db.transactions.unshift(newTx);
  writeLocalDb(db);
  return newTx;
}

export async function deleteTransaction(id) {
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      await pgPool.query('DELETE FROM transactions WHERE id = $1', [id]);
      return true;
    } catch (err) {
      console.error('Postgres deleteTransaction error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) return true;
    handleSupabaseError('deleteTransaction', error);
  }

  const db = readLocalDb();
  db.transactions = (db.transactions || []).filter(t => t.id !== id);
  writeLocalDb(db);
  return true;
}

export async function getRecurringBills() {
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const { rows } = await pgPool.query('SELECT * FROM recurring_bills ORDER BY due_day_of_month ASC');
      return rows.map(normalizePgBill);
    } catch (err) {
      console.error('Postgres getRecurringBills error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const { data, error } = await supabase.from('recurring_bills').select('*').order('due_day_of_month', { ascending: true });
    if (!error && data) return data;
    if (error) handleSupabaseError('getRecurringBills', error);
  }

  const db = readLocalDb();
  return db.recurring_bills || [];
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

  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const profile = await getProfile();
      const { rows } = await pgPool.query(
        `INSERT INTO recurring_bills (id, user_id, title, amount, category, due_day_of_month, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [newBill.id, profile?.id || DEFAULT_PROFILE_ID, newBill.title, newBill.amount, newBill.category, newBill.due_day_of_month, newBill.is_active]
      );
      if (rows[0]) return normalizePgBill(rows[0]);
    } catch (err) {
      console.error('Postgres addRecurringBill error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const profile = await getProfile();
    const { data, error } = await supabase
      .from('recurring_bills')
      .insert([{ ...newBill, user_id: profile?.id }])
      .select()
      .single();
    if (!error && data) return data;
    if (error) handleSupabaseError('addRecurringBill', error);
  }

  const db = readLocalDb();
  db.recurring_bills.push(newBill);
  writeLocalDb(db);
  return newBill;
}

export async function toggleRecurringBill(id, isActive) {
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      const { rows } = await pgPool.query(
        'UPDATE recurring_bills SET is_active = $1 WHERE id = $2 RETURNING *',
        [Boolean(isActive), id]
      );
      if (rows[0]) return normalizePgBill(rows[0]);
    } catch (err) {
      console.error('Postgres toggleRecurringBill error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const { data, error } = await supabase
      .from('recurring_bills')
      .update({ is_active: isActive })
      .eq('id', id)
      .select()
      .single();
    if (!error && data) return data;
    if (error) handleSupabaseError('toggleRecurringBill', error);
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
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      await pgPool.query('DELETE FROM recurring_bills WHERE id = $1', [id]);
      return true;
    } catch (err) {
      console.error('Postgres deleteRecurringBill error:', err.message);
    }
  }

  if (isSupabaseAvailable()) {
    const { error } = await supabase.from('recurring_bills').delete().eq('id', id);
    if (!error) return true;
    handleSupabaseError('deleteRecurringBill', error);
  }

  const db = readLocalDb();
  db.recurring_bills = (db.recurring_bills || []).filter(b => b.id !== id);
  writeLocalDb(db);
  return true;
}

export async function resetToDemoData() {
  if (isPostgresConfigured && pgPool) {
    try {
      await ensurePgSchema();
      await pgPool.query('DELETE FROM transactions');
      await pgPool.query('DELETE FROM recurring_bills');
      await seedPgDemoData();
      return {
        profile: await getProfile(),
        transactions: await getTransactions(),
        recurring_bills: await getRecurringBills()
      };
    } catch (err) {
      console.error('Postgres resetToDemoData error:', err.message);
    }
  }

  const fresh = buildDemoData();
  writeLocalDb(fresh);
  return fresh;
}
