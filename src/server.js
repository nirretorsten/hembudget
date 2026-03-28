const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'budget.db');

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'member',
    color TEXT NOT NULL DEFAULT '#c8a96e',
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    type TEXT NOT NULL CHECK(type IN ('income','expense')),
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL UNIQUE,
    monthly_limit REAL NOT NULL
  );
`);

// Migrations
try { db.exec(`ALTER TABLE transactions ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`); } catch(e) {}
try { db.exec(`ALTER TABLE users ADD COLUMN email TEXT`); } catch(e) {}

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

/* ── Users ── */
app.get('/api/users', (req, res) => {
  res.json(db.prepare('SELECT id,name,email,role,color,created_at FROM users ORDER BY id').all());
});

app.post('/api/users', (req, res) => {
  const { name, email, role, color } = req.body;
  if (!name) return res.status(400).json({ error: 'Namn krävs' });
  const info = db.prepare('INSERT INTO users (name,email,role,color) VALUES (?,?,?,?)').run(
    name, email || null, role || 'member', color || '#c8a96e'
  );
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/users/:id', (req, res) => {
  const { name, email, role, color } = req.body;
  db.prepare('UPDATE users SET name=?,email=?,role=?,color=? WHERE id=?').run(name, email || null, role, color, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/users/:id', (req, res) => {
  const count = db.prepare('SELECT COUNT(*) FROM users').pluck().get();
  if (count <= 1) return res.status(400).json({ error: 'Minst en användare måste finnas' });
  db.prepare('UPDATE transactions SET user_id=1 WHERE user_id=?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

/* ── Transactions ── */
app.get('/api/transactions', (req, res) => {
  const { month, user_id } = req.query;
  let sql = `SELECT t.*, u.name as user_name, u.color as user_color FROM transactions t LEFT JOIN users u ON t.user_id=u.id WHERE 1=1`;
  const params = [];
  if (month) { sql += ` AND strftime('%Y-%m', t.date) = ?`; params.push(month); }
  if (user_id) { sql += ` AND t.user_id = ?`; params.push(user_id); }
  sql += ` ORDER BY t.date DESC, t.id DESC LIMIT 300`;
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/transactions', (req, res) => {
  const { type, category, description, amount, date, user_id } = req.body;
  if (!type || !category || !description || !amount || !date || !user_id)
    return res.status(400).json({ error: 'Alla fält krävs' });
  const info = db.prepare(`INSERT INTO transactions (user_id,type,category,description,amount,date) VALUES (?,?,?,?,?,?)`)
    .run(user_id, type, category, description, parseFloat(amount), date);
  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/transactions/:id', (req, res) => {
  db.prepare('DELETE FROM transactions WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

/* ── Summary ── */
app.get('/api/summary2', (req, res) => {
  const { month } = req.query;
  const params = month ? [month] : [];
  const dateFilter = month ? `strftime('%Y-%m', date) = ?` : '1=1';

  const income = db.prepare(`SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='income' AND ${dateFilter}`).pluck().get(...params);
  const expense = db.prepare(`SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='expense' AND ${dateFilter}`).pluck().get(...params);
  const byCategory = db.prepare(`SELECT category, type, SUM(amount) as total FROM transactions WHERE ${dateFilter} GROUP BY category, type ORDER BY total DESC`).all(...params);
  const byUser = db.prepare(`SELECT t.user_id, u.name, u.color, t.type, SUM(t.amount) as total FROM transactions t LEFT JOIN users u ON t.user_id=u.id WHERE ${dateFilter} GROUP BY t.user_id, t.type`).all(...params);
  const monthly = db.prepare(`SELECT strftime('%Y-%m', date) as month, type, SUM(amount) as total FROM transactions WHERE date >= date('now', '-11 months','start of month') GROUP BY month, type ORDER BY month ASC`).all();

  res.json({ income, expense, balance: income - expense, byCategory, byUser, monthly });
});

/* ── Setup check ── */
app.get('/api/setup-needed', (req, res) => {
  const count = db.prepare('SELECT COUNT(*) FROM users').pluck().get();
  res.json({ needed: count === 0 });
});

app.post('/api/setup', (req, res) => {
  const count = db.prepare('SELECT COUNT(*) FROM users').pluck().get();
  if (count > 0) return res.status(400).json({ error: 'Redan konfigurerat' });
  const { name, color } = req.body;
  if (!name) return res.status(400).json({ error: 'Namn krävs' });
  const info = db.prepare('INSERT INTO users (name,role,color) VALUES (?,?,?)').run(name, 'admin', color || '#c8a96e');
  res.json({ id: info.lastInsertRowid });
});

app.listen(PORT, () => console.log(`HemBudget v3 running on port ${PORT}`));
