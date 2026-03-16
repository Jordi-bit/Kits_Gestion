import express from 'express';
import cors from 'cors';
import db from './db.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// --- ENDPOINTS ---

// Get all transactions
app.get('/api/transactions', (req, res) => {
  db.all('SELECT * FROM transactions ORDER BY date DESC, id DESC', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Add a new transaction
app.post('/api/transactions', (req, res) => {
  const { id, date, description, category, subcategory, income, expense } = req.body;
  
  const stmt = db.prepare(`
    INSERT INTO transactions (id, date, description, category, subcategory, income, expense)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(id, date, description, category, subcategory, income, expense, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ success: true, id: id });
  });
});

// Delete a transaction
app.delete('/api/transactions/:id', (req, res) => {
  const id = req.params.id;
  db.run('DELETE FROM transactions WHERE id = ?', id, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ success: true, deleted: this.changes });
  });
});

// --- STORE (CATEGORIES) ---

// Get categories (products)
app.get('/api/products', (req, res) => {
  db.get("SELECT value FROM store WHERE key = 'products'", (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (row) {
      res.json(JSON.parse(row.value));
    } else {
      res.json({});
    }
  });
});

// Update categories (products)
app.post('/api/products', (req, res) => {
  const products = req.body;
  const jsonString = JSON.stringify(products);
  
  db.run("UPDATE store SET value = ? WHERE key = 'products'", jsonString, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
       // Insert if it didn't exist for some reason
       db.run("INSERT INTO store (key, value) VALUES ('products', ?)", jsonString);
    }
    res.json({ success: true });
  });
});

app.listen(PORT, () => {
  console.log(`✅ Local API Server running on http://localhost:${PORT}`);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`⚠️ Port ${PORT} already in use, assuming server is already running.`);
  } else {
    console.error('Server error:', err);
  }
});
