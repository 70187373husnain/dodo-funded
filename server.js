const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const ADMIN_PASS = 'DodoAdmin@2026';

const db = new sqlite3.Database('./dodo.db', (err) => {
  if (err) console.error(err.message);
  else console.log('Connected to SQLite database.');
});

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    account_size INTEGER NOT NULL,
    status TEXT DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`ALTER TABLE applications ADD COLUMN status TEXT DEFAULT 'Pending'`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS payouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trader TEXT NOT NULL,
    account_size TEXT NOT NULL,
    method TEXT NOT NULL,
    payout_date TEXT NOT NULL,
    amount TEXT NOT NULL
  )`, () => {
    db.get(`SELECT COUNT(*) as count FROM payouts`, (err, row) => {
      if (row && row.count === 0) {
        const stmt = db.prepare(`INSERT INTO payouts (trader, account_size, method, payout_date, amount) VALUES (?, ?, ?, ?, ?)`);
        stmt.run('A. Khan', '$100,000', 'Bank transfer', '5 Dec 2026', '$6,420');
        stmt.run('M. Rossi', '$50,000', 'USDT', '3 Dec 2026', '$2,980');
        stmt.run('S. Ali', '$25,000', 'Bank transfer', '2 Dec 2026', '$1,150');
        stmt.run('J. Park', '$200,000', 'USDT', '30 Nov 2026', '$11,300');
        stmt.finalize();
      }
    });
  });

  db.run(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quote TEXT NOT NULL,
    author TEXT NOT NULL,
    role TEXT NOT NULL
  )`, () => {
    db.get(`SELECT COUNT(*) as count FROM reviews`, (err, row) => {
      if (row && row.count === 0) {
        const stmt = db.prepare(`INSERT INTO reviews (quote, author, role) VALUES (?, ?, ?)`);
        stmt.run('The single phase and no time limit let me trade my own plan without rushing.', 'Ahmed R.', '$50,000 funded trader');
        stmt.run('My first payout arrived the next day, and the challenge fee came back with it.', 'Sara T.', '$25,000 funded trader');
        stmt.run('The rules are written clearly, so I always knew exactly where my loss limits were.', 'Daniel K.', '$100,000 funded trader');
        stmt.finalize();
      }
    });
  });
});

const auth = (req, res, next) => {
  if (req.headers['x-admin-pass'] !== ADMIN_PASS) return res.status(401).json({ error: 'Unauthorized' });
  next();
};

app.post('/api/signup', (req, res) => {
  const { name, email, size } = req.body;
  if (!name || !email || !size) return res.status(400).json({ error: 'All fields required' });
  db.run(`INSERT INTO applications (name, email, account_size) VALUES (?, ?, ?)`, [name, email, size], function (err) {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ success: true, id: this.lastID });
  });
});

app.get('/api/public-data', (req, res) => {
  db.all(`SELECT * FROM payouts ORDER BY id DESC`, [], (err, payouts) => {
    db.all(`SELECT * FROM reviews ORDER BY id DESC`, [], (err2, reviews) => {
      res.json({ payouts: payouts || [], reviews: reviews || [] });
    });
  });
});

app.get('/api/admin/all', auth, (req, res) => {
  db.all(`SELECT * FROM applications ORDER BY id DESC`, [], (err, applications) => {
    db.all(`SELECT * FROM payouts ORDER BY id DESC`, [], (err2, payouts) => {
      db.all(`SELECT * FROM reviews ORDER BY id DESC`, [], (err3, reviews) => {
        res.json({ applications: applications || [], payouts: payouts || [], reviews: reviews || [] });
      });
    });
  });
});

app.patch('/api/admin/applications/:id', auth, (req, res) => {
  db.run(`UPDATE applications SET status = ? WHERE id = ?`, [req.body.status, req.params.id], (err) => {
    res.json({ success: !err });
  });
});

app.delete('/api/admin/applications/:id', auth, (req, res) => {
  db.run(`DELETE FROM applications WHERE id = ?`, [req.params.id], (err) => res.json({ success: !err }));
});

app.post('/api/admin/payouts', auth, (req, res) => {
  const { trader, account_size, method, payout_date, amount } = req.body;
  db.run(`INSERT INTO payouts (trader, account_size, method, payout_date, amount) VALUES (?, ?, ?, ?, ?)`,
    [trader, account_size, method, payout_date, amount], (err) => res.json({ success: !err }));
});

app.delete('/api/admin/payouts/:id', auth, (req, res) => {
  db.run(`DELETE FROM payouts WHERE id = ?`, [req.params.id], (err) => res.json({ success: !err }));
});

app.post('/api/admin/reviews', auth, (req, res) => {
  const { quote, author, role } = req.body;
  db.run(`INSERT INTO reviews (quote, author, role) VALUES (?, ?, ?)`, [quote, author, role], (err) => res.json({ success: !err }));
});

app.delete('/api/admin/reviews/:id', auth, (req, res) => {
  db.run(`DELETE FROM reviews WHERE id = ?`, [req.params.id], (err) => res.json({ success: !err }));
});

app.get('/api/admin', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dodo Funded – Admin Control Center</title>
<style>
  :root{--ink:#13233A;--paper:#EEF1F4;--signal:#E8A33D;--win:#1F7A5C;--loss:#B5412F;--line:#CBD3DD}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,-apple-system,sans-serif;background:var(--paper);color:var(--ink);line-height:1.5}
  .login-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
  .login-box{background:#fff;padding:36px;border-radius:12px;border:1px solid var(--line);width:100%;max-width:400px;text-align:center}
  .login-box h1{margin-bottom:8px;font-size:1.8rem} .login-box h1 span{color:var(--signal)}
  .login-box input{width:100%;padding:12px;margin:16px 0 12px;border:1px solid var(--line);border-radius:6px;font:inherit}
  .btn{background:var(--ink);color:#fff;border:0;padding:11px 18px;border-radius:6px;font-weight:700;cursor:pointer;font:inherit}
  .btn.alt{background:var(--signal);color:var(--ink)}
  .btn.sm{padding:6px 12px;font-size:.85rem}
  .btn.del{background:var(--loss)}
  header{background:var(--ink);color:#fff;padding:16px 28px;display:flex;justify-content:space-between;align-items:center}
  header h2{font-size:1.3rem} header span{color:var(--signal)}
  .wrap{max-width:1180px;margin:26px auto;padding:0 20px}
  .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:24px}
  .stat{background:#fff;padding:20px;border-radius:10px;border:1px solid var(--line)}
  .stat small{color:#5B6B80;font-weight:600;display:block}
  .stat strong{font-size:1.9rem;color:var(--ink)}
  .tabs{display:flex;gap:10px;margin-bottom:18px;flex-wrap:wrap}
  .tabs button{background:#fff;color:var(--ink);border:1px solid var(--line);padding:10px 18px;border-radius:8px;font-weight:700;cursor:pointer}
  .tabs button.active{background:var(--ink);color:#fff;border-color:var(--ink)}
  .card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:22px;overflow-x:auto}
  .bar{display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap;align-items:center}
  .bar input,.bar select{padding:9px 12px;border:1px solid var(--line);border-radius:6px;font:inherit}
  table{width:100%;border-collapse:collapse}
  th,td{text-align:left;padding:12px 14px;border-bottom:1px solid var(--line)}
  th{background:#F8FAFC;font-size:.85rem;text-transform:uppercase;color:#5B6B80}
  select.st{padding:5px 8px;border-radius:5px;border:1px solid var(--line);font-weight:600}
  .badge-Approved,.badge-Funded{color:var(--win)} .badge-Rejected{color:var(--loss)}
  @media(max-width:800px){.stats{grid-template-columns:1fr 1fr}}
</style>
</head>
<body>

<div id="loginView" class="login-wrap">
  <div class="login-box">
    <h1>Dodo<span>Funded</span></h1>
    <p style="color:#5B6B80">Admin Control Center</p>
    <input type="password" id="pass" placeholder="Enter Admin Password" onkeydown="if(event.key==='Enter')login()">
    <button class="btn alt" style="width:100%" onclick="login()">Unlock Dashboard</button>
    <p id="err" style="color:var(--loss);margin-top:10px;font-weight:600"></p>
  </div>
</div>

<div id="dashView" style="display:none">
  <header>
    <h2>Dodo<span>Funded</span> · Control Center</h2>
    <div style="display:flex;gap:10px">
      <a href="/" target="_blank" class="btn sm alt" style="text-decoration:none">View Live Site ↗</a>
      <button class="btn sm" style="background:#2A3F5F" onclick="loadAll()">Refresh</button>
    </div>
  </header>

  <div class="wrap">
    <div class="stats">
      <div class="stat"><small>Total Applications</small><strong id="sTotal">0</strong></div>
      <div class="stat"><small>Pending Review</small><strong id="sPend" style="color:var(--signal)">0</strong></div>
      <div class="stat"><small>Requested Capital</small><strong id="sCap">\$0</strong></div>
      <div class="stat"><small>Published Payouts</small><strong id="sPay" style="color:var(--win)">\$0</strong></div>
    </div>

    <div class="tabs">
      <button class="active" onclick="switchTab('apps',this)">1. Challenge Applications</button>
      <button onclick="switchTab('pays',this)">2. Website Payouts Table</button>
      <button onclick="switchTab('revs',this)">3. Website Reviews</button>
    </div>

    <div id="tab-apps" class="card">
      <div class="bar">
        <input type="text" id="search" placeholder="Search by trader name or email..." oninput="renderApps()" style="flex:1;min-width:200px">
        <button class="btn sm" onclick="exportCSV()">Export CSV</button>
      </div>
      <table>
        <thead><tr><th>ID</th><th>Trader Name</th><th>Email</th><th>Account Size</th><th>Status</th><th>Date (UTC)</th><th>Action</th></tr></thead>
        <tbody id="appRows"></tbody>
      </table>
    </div>

    <div id="tab-pays" class="card" style="display:none">
      <h3 style="margin-bottom:12px">Add New Payout to Live Website</h3>
      <div class="bar">
        <input id="pTrader" placeholder="Trader (e.g. Z. Ahmed)">
        <input id="pAcc" placeholder="Account (e.g. \$100,000)">
        <select id="pMethod"><option>Bank transfer</option><option>USDT</option><option>Crypto</option></select>
        <input id="pDate" placeholder="Date (e.g. 9 Dec 2026)">
        <input id="pAmt" placeholder="Amount (e.g. \$4,500)">
        <button class="btn alt" onclick="addPayout()">+ Publish to Site</button>
      </div>
      <table>
        <thead><tr><th>Trader</th><th>Account</th><th>Method</th><th>Date</th><th>Amount</th><th>Action</th></tr></thead>
        <tbody id="payRows"></tbody>
      </table>
    </div>

    <div id="tab-revs" class="card" style="display:none">
      <h3 style="margin-bottom:12px">Add Trader Review to Live Website</h3>
      <div class="bar">
        <input id="rAuthor" placeholder="Name (e.g. Bilal M.)">
        <input id="rRole" placeholder="Tag (e.g.
