import sqlite3 from 'sqlite3';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

// Because we're using "type": "module" in package.json
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// In Electron production, we might want to store it in a specific path.
// For a portable app, we'll keep it in the user data folder or the app folder.
let dbPath;
if (process.env.DATABASE_PATH) {
  dbPath = process.env.DATABASE_PATH;
} else if (process.versions.electron) {
  dbPath = resolve(process.cwd(), 'database.sqlite');
} else {
  dbPath = resolve(__dirname, '../database.sqlite');
}

const db = new sqlite3.Database(dbPath);

// Initialize tables
db.serialize(() => {
  // Table for transactions
  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT NOT NULL,
      income REAL DEFAULT 0,
      expense REAL DEFAULT 0
    )
  `);

  // Table to hold the dynamic JSON for products structure (Key-Value)
  // Instead of a complex relational schema for the dynamic nested object,
  // we can simply store the entire JSON object in a single row under a key.
  db.run(`
    CREATE TABLE IF NOT EXISTS store (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // Seed default products if not exists
  db.get("SELECT value FROM store WHERE key = 'products'", (err, row) => {
    if (!row) {
      const defaultProducts = {
        'Leroy Merlyn': [],
        'Wallapop': ['mueble pared', 'pedestal', 'bartop', 'cuerpo entero', 'botonera'],
        'Ebay': ['mueble pared', 'pedestal', 'bartop', 'cuerpo entero', 'botonera'],
        'Ferreteria': []
      };
      db.run("INSERT INTO store (key, value) VALUES ('products', ?)", JSON.stringify(defaultProducts));
    }
  });
});

export default db;
