const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Yahan apna pasandida password set karein
const ADMIN_PASS = 'DodoAdmin@2026';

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

// Form submission save karne ke liye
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

// Password check karke data bhejne ke liye
app.get('/api/admin/applications', (req, res) => {
  if (req.headers['x-admin-pass'] !== ADMIN_PASS) {
    return res.status(401).json({ error: 'Wrong password' });
  }
  db.all(`SELECT * FROM applications ORDER BY created_at DESC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(rows);
  });
});

// Kisi record ko delete karne ke liye
app.delete('/api/admin/applications/:id', (req, res) => {
  if (req.headers['x-admin-pass'] !== ADMIN_PASS) {
    return res.status(401).json({ error: 'Wrong password' });
  }
  db.run(`DELETE FROM applications WHERE id = ?`, [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ success: true });
  });
});

// Admin Dashboard HTML Page
app.get('/api/admin', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dodo Funded – Admin Panel</title>
<style>
  body{font-family:system-ui,sans-serif;background:#EEF1F4;color:#13233A;margin:0;padding:30px}
  .box{max-width:960px;margin:0 auto;background:#fff;border:1px solid #CBD3DD;border-radius:10px;padding:28px}
  h1{margin:0 0 18px;font-size:1.6rem} h1 span{color:#E8A33D}
  input{padding:11px 14px;border:1px solid #CBD3DD;border-radius:6px;font:inherit;width:260px}
  button{padding:11px 20px;border:0;border-radius:6px;background:#13233A;color:#fff;font-weight:700;cursor:pointer}
  button.del{background:#B5412F;padding:6px 12px;font-size:.85rem}
  table{width:100%;border-collapse:collapse;margin-top:20px}
  th,td{text-align:left;padding:12px 14px;border-bottom:1px solid #CBD3DD}
  th{background:#13233A;color:#fff}
  #err{color:#B5412F;margin-top:10px;font-weight:600}
</style>
</head>
<body>
<div class="box">
  <h1>Dodo<span>Funded</span> Admin Panel</h1>
  <div id="login">
    <input type="password" id="pass" placeholder="Enter Admin Password">
    <button onclick="loadData()">Login</button>
    <div id="err"></div>
  </div>
  <div id="panel" style="display:none">
    <button onclick="loadData()">Refresh Data</button>
    <table>
      <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Account Size</th><th>Date (UTC)</th><th>Action</th></tr></thead>
      <tbody id="rows"></tbody>
    </table>
  </div>
</div>
<script>
let savedPass = '';
async function loadData() {
  const p = document.getElementById('pass').value || savedPass;
  const res = await fetch('/api/admin/applications', { headers: { 'x-admin-pass': p } });
  if (!res.ok) {
    document.getElementById('err').textContent = 'Ghalat password! Dobara koshish karein.';
    return;
  }
  savedPass = p;
  const data = await res.json();
  document.getElementById('login').style.display = 'none';
  document.getElementById('panel').style.display = 'block';
  document.getElementById('rows').innerHTML = data.length ? data.map(r =>
    '<tr><td>' + r.id + '</td><td>' + r.name + '</td><td>' + r.email +
    '</td><td>$' + Number(r.account_size).toLocaleString() + '</td><td>' + r.created_at +
    '</td><td><button class="del" onclick="delRow(' + r.id + ')">Delete</button></td></tr>'
  ).join('') : '<tr><td colspan="6">Abhi koi record mojood nahi.</td></tr>';
}
async function delRow(id) {
  if (!confirm('Kya aap waqai ye record delete karna chahte hain?')) return;
  await fetch('/api/admin/applications/' + id, { method: 'DELETE', headers: { 'x-admin-pass': savedPass } });
  loadData();
}
</script>
</body>
</html>`);
});

app.listen(3000, '127.0.0.1', () => {
  console.log('Backend running on port 3000');
});
