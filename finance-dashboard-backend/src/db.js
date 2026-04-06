const fs = require("node:fs/promises");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const sqlite3 = require("sqlite3").verbose();

let db;

function connect(databasePath) {
  return new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(databasePath, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve(connection);
      }
    });
  });
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ lastID: this.lastID, changes: this.changes });
      }
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
      } else {
        resolve(row);
      }
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
}

async function initDb() {
  if (db) {
    return dbApi;
  }

  const dataDir = path.join(process.cwd(), "data");
  const dbPath = path.join(dataDir, "finance.db");
  await fs.mkdir(dataDir, { recursive: true });

  db = await connect(dbPath);

  await run("PRAGMA foreign_keys = ON");

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('viewer', 'analyst', 'admin')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS financial_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL CHECK(amount > 0),
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      category TEXT NOT NULL,
      record_date TEXT NOT NULL,
      notes TEXT,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      deleted_at TEXT,
      FOREIGN KEY (created_by) REFERENCES users(id)
    )
  `);

  await run("CREATE INDEX IF NOT EXISTS idx_records_record_date ON financial_records(record_date)");
  await run("CREATE INDEX IF NOT EXISTS idx_records_category ON financial_records(category)");
  await run("CREATE INDEX IF NOT EXISTS idx_records_type ON financial_records(type)");
  await run("CREATE INDEX IF NOT EXISTS idx_records_deleted_at ON financial_records(deleted_at)");

  const seedCount = await get("SELECT COUNT(*) AS total FROM users");
  if (seedCount.total === 0) {
    const users = [
      {
        username: "admin",
        fullName: "System Admin",
        password: "admin123",
        role: "admin",
      },
      {
        username: "analyst",
        fullName: "Data Analyst",
        password: "analyst123",
        role: "analyst",
      },
      {
        username: "viewer",
        fullName: "Dashboard Viewer",
        password: "viewer123",
        role: "viewer",
      },
    ];

    for (const user of users) {
      const hash = await bcrypt.hash(user.password, 10);
      await run(
        `
        INSERT INTO users (username, full_name, password_hash, role, is_active)
        VALUES (?, ?, ?, ?, 1)
      `,
        [user.username, user.fullName, hash, user.role]
      );
    }
  }

  return dbApi;
}

function getDb() {
  if (!db) {
    throw new Error("Database has not been initialized. Call initDb first.");
  }
  return dbApi;
}

const dbApi = { run, get, all };

module.exports = { initDb, getDb };
