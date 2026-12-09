const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

const ADMIN_PASS = 'DodoAdmin@2026';
const db = new sqlite3.Database('./dodo.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS applications (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, account_size INTEGER, status TEXT DEFAULT 'Pending', created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  db.run(`ALTER TABLE applications ADD COLUMN status TEXT DEFAULT 'Pending'`, () => {});
  db.run(`CREATE TABLE IF NOT EXISTS payouts (id INTEGER PRIMARY KEY AUTOINCREMENT, trader TEXT, account_size TEXT, method TEXT, payout_date TEXT, amount TEXT)`, () => {
    db.get(`SELECT COUNT(*) as c FROM payouts`, (e, r) => {
      if (r && r.c === 0) {
        const s = db.prepare(`INSERT INTO payouts (trader, account_size, method, payout_date, amount) VALUES (?,?,?,?,?)`);
        s.run('A. Khan', '$100,000', 'Bank transfer', '5 Dec 2026', '$6,420');
        s.run('M. Rossi', '$50,000', 'USDT', '3 Dec 2026', '$2,980');
        s.run('S. Ali', '$25,000', 'Bank transfer', '2 Dec 2026', '$1,150');
        s.run('J. Park', '$200,000', 'USDT', '30 Nov 2026', '$11,300');
        s.finalize();
      }
    });
  });
  db.run(`CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, quote TEXT, author TEXT, role TEXT)`, () => {
    db.get(`SELECT COUNT(*) as c FROM reviews`, (e, r) => {
      if (r && r.c === 0) {
        const s = db.prepare(`INSERT INTO reviews (quote, author, role) VALUES (?,?,?)`);
        s.run('The single phase and no time limit let me trade my own plan without rushing.', 'Ahmed R.', '$50,000 funded trader');
        s.run('My first payout arrived the next day, and the challenge fee came back with it.', 'Sara T.', '$25,000 funded trader');
        s.run('The rules are written clearly, so I always knew exactly where my loss limits were.', 'Daniel K.', '$100,000 funded trader');
        s.finalize();
      }
    });
  });
});

const auth = (req, res, next) => req.headers['x-admin-pass'] === ADMIN_PASS ? next() : res.status(401).json({ error: 'Unauthorized' });

app.post('/api/signup', (req, res) => {
  const { name, email, size } = req.body;
  if (!name || !email || !size) return res.status(400).json({ error: 'Required' });
  db.run(`INSERT INTO applications (name, email, account_size) VALUES (?,?,?)`, [name, email, size], function(err) {
    res.json({ success: !err, id: this.lastID });
  });
});

app.get('/api/public-data', (req, res) => {
  db.all(`SELECT * FROM payouts ORDER BY id DESC`, [], (e, payouts) => {
    db.all(`SELECT * FROM reviews ORDER BY id DESC`, [], (e2, reviews) => res.json({ payouts: payouts || [], reviews: reviews || [] }));
  });
});

app.get('/api/admin/all', auth, (req, res) => {
  db.all(`SELECT * FROM applications ORDER BY id DESC`, [], (e, applications) => {
    db.all(`SELECT * FROM payouts ORDER BY id DESC`, [], (e2, payouts) => {
      db.all(`SELECT * FROM reviews ORDER BY id DESC`, [], (e3, reviews) => res.json({ applications: applications || [], payouts: payouts || [], reviews: reviews || [] }));
    });
  });
});

app.patch('/api/admin/applications/:id', auth, (req, res) => db.run(`UPDATE applications SET status=? WHERE id=?`, [req.body.status, req.params.id], e => res.json({ success: !e })));
app.delete('/api/admin/applications/:id', auth, (req, res) => db.run(`DELETE FROM applications WHERE id=?`, [req.params.id], e => res.json({ success: !e })));
app.post('/api/admin/payouts', auth, (req, res) => {
  const { trader, account_size, method, payout_date, amount } = req.body;
  db.run(`INSERT INTO payouts (trader, account_size, method, payout_date, amount) VALUES (?,?,?,?,?)`, [trader, account_size, method, payout_date, amount], e => res.json({ success: !e }));
});
app.delete('/api/admin/payouts/:id', auth, (req, res) => db.run(`DELETE FROM payouts WHERE id=?`, [req.params.id], e => res.json({ success: !e })));
app.post('/api/admin/reviews', auth, (req, res) => {
  const { quote, author, role } = req.body;
  db.run(`INSERT INTO reviews (quote, author, role) VALUES (?,?,?)`, [quote, author, role], e => res.json({ success: !e }));
});
app.delete('/api/admin/reviews/:id', auth, (req, res) => db.run(`DELETE FROM reviews WHERE id=?`, [req.params.id], e => res.json({ success: !e })));

app.get('/api/admin', (req, res) => res.sendFile(__dirname + '/admin.html'));

app.listen(3000, '127.0.0.1', () => console.log('Backend running on port 3000'));
