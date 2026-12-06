require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("Set JWT_SECRET in .env (at least 32 characters).");
  process.exit(1);
}
const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "lagosbetmax.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','admin')),
 active INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS events (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 sport TEXT NOT NULL DEFAULT 'Football',
 country TEXT NOT NULL DEFAULT '',
 league TEXT NOT NULL DEFAULT '',
 home_team TEXT NOT NULL,
 away_team TEXT NOT NULL,
 kickoff TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'upcoming' CHECK(status IN ('upcoming','live','finished','suspended')),
 featured INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS markets (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS selections (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 market_id INTEGER NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
 label TEXT NOT NULL,
 odds REAL NOT NULL CHECK(odds > 1.0),
 active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS betslips (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 selections_json TEXT NOT NULL,
 combined_odds REAL NOT NULL,
 state TEXT NOT NULL DEFAULT 'saved' CHECK(state IN ('saved','voided')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_events_kickoff ON events(kickoff);
CREATE INDEX IF NOT EXISTS idx_markets_event ON markets(event_id);
CREATE INDEX IF NOT EXISTS idx_selections_market ON selections(market_id);
`);

const countUsers = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
if (countUsers === 0) {
  const now = new Date();
  const demoEvents = [
    ["Football","England","Premier League","Newcastle United","Sunderland AFC",new Date(now.getTime()+86400000).toISOString(),"upcoming",1],
    ["Football","England","Premier League","Everton FC","Fulham FC",new Date(now.getTime()+90000000).toISOString(),"upcoming",1],
    ["Football","Italy","Serie A","Lazio Rome","Atalanta BC",new Date(now.getTime()+93600000).toISOString(),"upcoming",1],
    ["Football","Spain","La Liga","Real Madrid","Sevilla FC",new Date(now.getTime()+172800000).toISOString(),"upcoming",1],
    ["Football","Germany","Bundesliga","Bayern Munich","Borussia Dortmund",new Date(now.getTime()+176400000).toISOString(),"upcoming",1]
  ];
  const addEvent = db.prepare("INSERT INTO events(sport,country,league,home_team,away_team,kickoff,status,featured) VALUES(?,?,?,?,?,?,?,?)");
  const addMarket = db.prepare("INSERT INTO markets(event_id,name) VALUES(?,?)");
  const addSelection = db.prepare("INSERT INTO selections(market_id,label,odds) VALUES(?,?,?)");
  const seed = db.transaction(() => {
    for (const e of demoEvents) {
      const info = addEvent.run(...e);
      const m = addMarket.run(info.lastInsertRowid, "Match Result (1X2)");
      [["1",2.05],["X",3.25],["2",3.60]].forEach(s => addSelection.run(m.lastInsertRowid, ...s));
      const m2 = addMarket.run(info.lastInsertRowid, "Total Goals");
      [["Over 1.5",1.35],["Over 2.5",1.95],["Under 2.5",1.85]].forEach(s => addSelection.run(m2.lastInsertRowid, ...s));
      const m3 = addMarket.run(info.lastInsertRowid, "Both Teams To Score");
      [["Yes",1.80],["No",1.95]].forEach(s => addSelection.run(m3.lastInsertRowid, ...s));
    }
  });
  seed();
}

function signToken(user) {
  return jwt.sign({ id:user.id, role:user.role, email:user.email }, JWT_SECRET, { expiresIn:"12h" });
}
function auth(required=true) {
  return (req,res,next) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return required ? res.status(401).json({error:"Tafadhali ingia kwenye akaunti."}) : next();
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const user = db.prepare("SELECT id,name,email,role,active FROM users WHERE id=?").get(payload.id);
      if (!user || !user.active) return res.status(401).json({error:"Akaunti haipatikani."});
      req.user = user; next();
    } catch { return res.status(401).json({error:"Session imeisha. Ingia tena."}); }
  };
}
function admin(req,res,next) {
  if (!req.user || req.user.role !== "admin") return res.status(403).json({error:"Admin Mkuu pekee ndiye anayeruhusiwa."});
  next();
}
const limiter = rateLimit({ windowMs:15*60*1000, limit:120, standardHeaders:true, legacyHeaders:false });
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true }));
app.use(express.json({limit:"200kb"}));
app.use("/api", limiter);

app.get("/api/health", (req,res) => res.json({ok:true, service:"LagosBetMax", mode:"pre-licensing"}));

app.post("/api/auth/register", (req,res) => {
  const {name,email,password} = req.body || {};
  if (!name || !email || !password || String(password).length < 10)
    return res.status(400).json({error:"Jaza jina, barua pepe na password yenye angalau herufi 10."});
  try {
    const hash = bcrypt.hashSync(String(password), 12);
    const info = db.prepare("INSERT INTO users(name,email,password_hash) VALUES(?,?,?)")
      .run(String(name).trim(),String(email).trim().toLowerCase(),hash);
    const user = db.prepare("SELECT id,name,email,role FROM users WHERE id=?").get(info.lastInsertRowid);
    res.status(201).json({token:signToken(user),user});
  } catch (e) { res.status(409).json({error:"Barua pepe hii tayari imesajiliwa."}); }
});
app.post("/api/auth/login", (req,res) => {
  const {email,password} = req.body || {};
  const user = db.prepare("SELECT * FROM users WHERE email=?").get(String(email||"").trim().toLowerCase());
  if (!user || !user.active || !bcrypt.compareSync(String(password||""),user.password_hash))
    return res.status(401).json({error:"Barua pepe au password si sahihi."});
  const safe = {id:user.id,name:user.name,email:user.email,role:user.role};
  res.json({token:signToken(safe),user:safe});
});
app.get("/api/me", auth(), (req,res) => res.json({user:req.user}));

app.get("/api/events", (req,res) => {
  const {sport,status,search} = req.query;
  let sql = "SELECT * FROM events WHERE 1=1";
  const args = [];
  if (sport && sport !== "All") { sql += " AND sport=?"; args.push(sport); }
  if (status && status !== "all") { sql += " AND status=?"; args.push(status); }
  if (search) { sql += " AND (home_team LIKE ? OR away_team LIKE ? OR league LIKE ?)"; const q=`%${search}%`; args.push(q,q,q); }
  sql += " ORDER BY CASE status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END, kickoff ASC LIMIT 150";
  const events = db.prepare(sql).all(...args).map(e => ({
    ...e,
    markets: db.prepare(`SELECT m.id,m.name,m.active,s.id AS selection_id,s.label,s.odds,s.active AS selection_active
      FROM markets m LEFT JOIN selections s ON s.market_id=m.id
      WHERE m.event_id=? ORDER BY m.id,s.id`).all(e.id)
  }));
  res.json({events});
});
app.get("/api/betslips", auth(), (req,res) => {
  const slips = db.prepare("SELECT * FROM betslips WHERE user_id=? ORDER BY id DESC LIMIT 50").all(req.user.id)
    .map(s => ({...s,selections:JSON.parse(s.selections_json)}));
  res.json({betslips:slips});
});
// Pre-licensing: customers can save selections as a private slip, but cannot stake money or place wagers.
app.post("/api/betslips", auth(), (req,res) => {
  const ids = Array.isArray(req.body.selectionIds) ? [...new Set(req.body.selectionIds.map(Number))] : [];
  if (!ids.length || ids.length > 20) return res.status(400).json({error:"Chagua angalau selection moja (zisizidi 20)."});
  const placeholders = ids.map(()=>"?").join(",");
  const rows = db.prepare(`SELECT s.id,s.label,s.odds,m.name AS market,e.home_team,e.away_team,e.kickoff,e.status
    FROM selections s JOIN markets m ON m.id=s.market_id JOIN events e ON e.id=m.event_id
    WHERE s.id IN (${placeholders}) AND s.active=1 AND m.active=1 AND e.status IN ('upcoming','live')`).all(...ids);
  if (rows.length !== ids.length) return res.status(400).json({error:"Baadhi ya odds zimebadilika au hazipatikani. Refresh mechi."});
  const combined = rows.reduce((v,r)=>v*r.odds,1);
  const info = db.prepare("INSERT INTO betslips(user_id,selections_json,combined_odds) VALUES(?,?,?)")
    .run(req.user.id,JSON.stringify(rows),Number(combined.toFixed(2)));
  res.status(201).json({message:"Bet slip imehifadhiwa. Kuweka dau la pesa halisi bado kumezimwa hadi leseni na mifumo husika iwe tayari.",id:info.lastInsertRowid,combinedOdds:Number(combined.toFixed(2))});
});

app.get("/api/admin/summary", auth(), admin, (req,res) => {
  res.json({
    users:db.prepare("SELECT COUNT(*) n FROM users WHERE role='customer'").get().n,
    events:db.prepare("SELECT COUNT(*) n FROM events").get().n,
    upcoming:db.prepare("SELECT COUNT(*) n FROM events WHERE status='upcoming'").get().n,
    live:db.prepare("SELECT COUNT(*) n FROM events WHERE status='live'").get().n,
    slips:db.prepare("SELECT COUNT(*) n FROM betslips").get().n
  });
});
app.get("/api/admin/users", auth(), admin, (req,res) => {
  res.json({users:db.prepare("SELECT id,name,email,role,active,created_at FROM users ORDER BY id DESC LIMIT 200").all()});
});
app.patch("/api/admin/users/:id", auth(), admin, (req,res) => {
  const active = req.body.active ? 1 : 0;
  db.prepare("UPDATE users SET active=? WHERE id=? AND role='customer'").run(active,Number(req.params.id));
  res.json({ok:true});
});
app.post("/api/admin/events", auth(), admin, (req,res) => {
  const {sport="Football",country="",league="",homeTeam,awayTeam,kickoff,status="upcoming",featured=false} = req.body || {};
  if (!homeTeam || !awayTeam || !kickoff) return res.status(400).json({error:"Timu zote na muda wa mechi vinahitajika."});
  const info = db.prepare("INSERT INTO events(sport,country,league,home_team,away_team,kickoff,status,featured) VALUES(?,?,?,?,?,?,?,?)")
    .run(sport,country,league,homeTeam,awayTeam,new Date(kickoff).toISOString(),status,featured?1:0);
  res.status(201).json({id:info.lastInsertRowid});
});
app.patch("/api/admin/events/:id", auth(), admin, (req,res) => {
  const allowed = ["sport","country","league","home_team","away_team","kickoff","status","featured"];
  const fields = Object.keys(req.body||{}).filter(k=>allowed.includes(k));
  if (!fields.length) return res.status(400).json({error:"Hakuna mabadiliko yaliyotumwa."});
  const values = fields.map(k=>k==="featured"?(req.body[k]?1:0):req.body[k]);
  const sql = `UPDATE events SET ${fields.map(k=>`${k}=?`).join(",")} WHERE id=?`;
  db.prepare(sql).run(...values,Number(req.params.id));
  res.json({ok:true});
});
app.delete("/api/admin/events/:id", auth(), admin, (req,res) => {
  db.prepare("DELETE FROM events WHERE id=?").run(Number(req.params.id));
  res.json({ok:true});
});
app.post("/api/admin/events/:id/markets", auth(), admin, (req,res) => {
  const {name,selections=[]} = req.body||{};
  if (!name || !Array.isArray(selections) || !selections.length) return res.status(400).json({error:"Jina la soko na odds zinahitajika."});
  const add = db.transaction(() => {
    const m = db.prepare("INSERT INTO markets(event_id,name) VALUES(?,?)").run(Number(req.params.id),name);
    const ins = db.prepare("INSERT INTO selections(market_id,label,odds) VALUES(?,?,?)");
    for (const s of selections) {
      if (!s.label || !Number.isFinite(Number(s.odds)) || Number(s.odds)<=1) throw new Error("Odds lazima ziwe zaidi ya 1.00.");
      ins.run(m.lastInsertRowid,s.label,Number(s.odds));
    }
    return m.lastInsertRowid;
  });
  try { res.status(201).json({marketId:add()}); } catch(e) { res.status(400).json({error:e.message}); }
});
app.patch("/api/admin/selections/:id", auth(), admin, (req,res) => {
  const {odds,active} = req.body||{};
  if (odds !== undefined && (!Number.isFinite(Number(odds)) || Number(odds)<=1)) return res.status(400).json({error:"Odds lazima ziwe zaidi ya 1.00."});
  db.prepare("UPDATE selections SET odds=COALESCE(?,odds), active=COALESCE(?,active) WHERE id=?")
    .run(odds===undefined?null:Number(odds),active===undefined?null:(active?1:0),Number(req.params.id));
  res.json({ok:true});
});
app.get("/api/admin/betslips", auth(), admin, (req,res) => {
  res.json({betslips:db.prepare(`SELECT b.id,b.combined_odds,b.state,b.created_at,u.name,u.email
    FROM betslips b JOIN users u ON u.id=b.user_id ORDER BY b.id DESC LIMIT 200`).all()});
});

app.get("/", (req,res) => res.sendFile(path.join(__dirname,"index.html")));
app.get("/app.js", (req,res) => res.sendFile(path.join(__dirname,"app.js")));
app.get("/styles.css", (req,res) => res.sendFile(path.join(__dirname,"styles.css")));
app.get("/manifest.webmanifest", (req,res) => res.sendFile(path.join(__dirname,"manifest.webmanifest")));
app.get("/sw.js", (req,res) => res.sendFile(path.join(__dirname,"sw.js")));
app.listen(PORT,()=>console.log(`LagosBetMax running on port ${PORT}`));
