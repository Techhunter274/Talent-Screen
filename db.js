const path = require('path');
const fs = require('fs');

// Use /tmp on Railway (writable), or local dir otherwise
const DB_DIR = process.env.RAILWAY_ENVIRONMENT ? '/tmp' : __dirname;
const DB_PATH = process.env.DATABASE_PATH || path.join(DB_DIR, 'talentscreen.db');

let db;
try {
  const Database = require('better-sqlite3');
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  console.log('✓ SQLite loaded via better-sqlite3 at', DB_PATH);
} catch (err) {
  console.error('✗ better-sqlite3 failed:', err.message);
  process.exit(1);
}

function initDB() {
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS candidates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT,
        linkedin_url TEXT,
        gender TEXT,
        race TEXT,
        location TEXT,
        willing_to_relocate TEXT,
        education TEXT,
        years_experience TEXT,
        current_company TEXT,
        reason_for_leaving TEXT,
        notice_period TEXT,
        current_salary INTEGER,
        benefits TEXT,
        salary_expectation INTEGER,
        business_unit TEXT,
        roles_considered TEXT,
        general_notes TEXT,
        tas TEXT,
        tss TEXT,
        source TEXT,
        source_other TEXT,
        agency_name TEXT,
        stage TEXT DEFAULT 'Screened',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS candidate_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        candidate_id INTEGER NOT NULL,
        note TEXT NOT NULL,
        created_by TEXT DEFAULT 'Recruiter',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (candidate_id) REFERENCES candidates(id)
      );

      CREATE TABLE IF NOT EXISTS candidate_stage_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        candidate_id INTEGER NOT NULL,
        stage TEXT NOT NULL,
        note TEXT,
        changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (candidate_id) REFERENCES candidates(id)
      );

      CREATE TABLE IF NOT EXISTS custom_fields (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        field_key TEXT UNIQUE NOT NULL,
        field_label TEXT NOT NULL,
        field_type TEXT NOT NULL DEFAULT 'text',
        options TEXT,
        required INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0,
        active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS candidate_custom_values (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        candidate_id INTEGER NOT NULL,
        field_key TEXT NOT NULL,
        value TEXT,
        FOREIGN KEY (candidate_id) REFERENCES candidates(id),
        UNIQUE(candidate_id, field_key)
      );

      CREATE TABLE IF NOT EXISTS candidate_files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        candidate_id INTEGER NOT NULL,
        filename TEXT NOT NULL,
        mimetype TEXT,
        data TEXT NOT NULL,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (candidate_id) REFERENCES candidates(id)
      );
    `);
    console.log('✓ Database initialized at', DB_PATH);
  } catch (err) {
    console.error('✗ Database init failed:', err.message);
    process.exit(1);
  }
}

module.exports = { db, initDB };