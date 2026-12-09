const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const db = new sqlite3.Database('./dodo.db', (err) => {
  if (err) console.error(err.message);
  else console.log('Connected to SQLite database.');
});

db.run(`CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  account_size INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

app.post('/api/signup', (req, res) => {
  const { name, email, size } = req.body;
  if (!name || !email || !size) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  const sql = `INSERT INTO applications (name, email, account_size) VALUES (?, ?, ?)`;
  db.run(sql, [name, email, size], function (err) {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ success: true, id: this.lastID });
  });
});

app.get('/api/admin/applications', (req, res) => {
  db.all(`SELECT * FROM applications ORDER BY created_at DESC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(rows);
  });
});

app.listen(3000, '127.0.0.1', () => {
  console.log('Backend running on port 3000');
});
