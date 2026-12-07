require("dotenv").config();
const express=require("express"),helmet=require("helmet"),cors=require("cors"),rateLimit=require("express-rate-limit"),bcrypt=require("bcryptjs"),jwt=require("jsonwebtoken"),Database=require("better-sqlite3"),path=require("path"),fs=require("fs");
const app=express(),PORT=Number(process.env.PORT||3000),SECRET=process.env.JWT_SECRET||"";
if(SECRET.length<32){console.error("Set JWT_SECRET (32+ characters).");process.exit(1)}
app.use(helmet({contentSecurityPolicy:false}));app.use(cors());app.use(express.json({limit:"100kb"}));app.use(rateLimit({windowMs:900000,limit:300}));
const dir=path.join(__dirname,"data");fs.mkdirSync(dir,{recursive:true});const db=new Database(path.join(dir,"lagosbetmax.sqlite"));db.pragma("journal_mode=WAL");db.pragma("foreign_keys=ON");
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT DEFAULT 'user',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,sport TEXT,competition TEXT,home TEXT,away TEXT,starts_at TEXT,status TEXT DEFAULT 'upcoming',home_score INTEGER,away_score INTEGER,data_source TEXT DEFAULT 'sample',updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS markets(id INTEGER PRIMARY KEY,event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,name TEXT,market_type TEXT,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS selections(id INTEGER PRIMARY KEY,market_id INTEGER REFERENCES markets(id) ON DELETE CASCADE,label TEXT,odds REAL,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS bets(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),stake_tzs INTEGER,combined_odds REAL,potential_return_tzs INTEGER,state TEXT DEFAULT 'demo-recorded',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS bet_items(id INTEGER PRIMARY KEY,bet_id INTEGER REFERENCES bets(id),event_name TEXT,market_name TEXT,selection_name TEXT,odds REAL);
CREATE TABLE IF NOT EXISTS wallet_ledger(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),kind TEXT,amount_tzs INTEGER,reference TEXT,note TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS payment_transactions(
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
 provider TEXT NOT NULL, provider_reference TEXT, client_reference TEXT NOT NULL UNIQUE,
 transaction_type TEXT NOT NULL CHECK(transaction_type IN ('deposit','withdrawal')),
 amount_tzs INTEGER NOT NULL CHECK(amount_tzs > 0), currency TEXT NOT NULL DEFAULT 'TZS',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','successful','failed','cancelled','reversed')),
 idempotency_key TEXT NOT NULL UNIQUE, provider_payload TEXT, failure_reason TEXT,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_payment_user_created ON payment_transactions(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_payment_provider_ref ON payment_transactions(provider,provider_reference);
CREATE TABLE IF NOT EXISTS payment_webhook_events(
 id INTEGER PRIMARY KEY, provider TEXT NOT NULL, event_id TEXT NOT NULL,
 received_at TEXT DEFAULT CURRENT_TIMESTAMP, processed_at TEXT,
 processing_status TEXT NOT NULL DEFAULT 'received', UNIQUE(provider,event_id)
);
CREATE TABLE IF NOT EXISTS wallet_accounts(
 user_id INTEGER PRIMARY KEY REFERENCES users(id), currency TEXT NOT NULL DEFAULT 'TZS',
 status TEXT NOT NULL DEFAULT 'locked', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);`);
// Safe additive migrations for customer phone sign-in.
if(!db.prepare("PRAGMA table_info(users)").all().some(x=>x.name==="phone"))db.exec("ALTER TABLE users ADD COLUMN phone TEXT");
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone) WHERE phone IS NOT NULL");
// Safe additive migration for ticket settlement fields.
if(!db.prepare("PRAGMA table_info(bets)").all().some(x=>x.name==="actual_return_tzs"))db.exec("ALTER TABLE bets ADD COLUMN actual_return_tzs INTEGER");

if(!db.prepare("SELECT COUNT(*) n FROM users").get().n&&process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')").run("LagosBetMax Admin",process.env.ADMIN_EMAIL.toLowerCase(),bcrypt.hashSync(process.env.ADMIN_PASSWORD,12))}

function auth(req,res,next){try{req.user=jwt.verify((req.headers.authorization||"").replace(/^Bearer\s+/i,""),SECRET);next()}catch{return res.status(401).json({error:"Please sign in again."})}}
function admin(req,res,next){if(req.user.role!=="admin")return res.status(403).json({error:"Admin only"});next()}
function token(u){return jwt.sign({sub:u.id,role:u.role,email:u.email},SECRET,{expiresIn:"12h"})}
function shape(e){return {...e,markets:db.prepare("SELECT m.id,m.name,m.market_type,m.active FROM markets m WHERE event_id=?").all(e.id).map(m=>({...m,selections:db.prepare("SELECT id,label,odds,active FROM selections WHERE market_id=?").all(m.id)}))}}
app.get("/api/health",(q,s)=>s.json({ok:true,version:"4.0.0",currency:"TZS",realMoneyEnabled:false,paymentIntegration:"anypay-adapter-awaiting-merchant-credentials",sportsDataConnected:!!process.env.SPORTS_API_BASE_URL}));
app.get("/api/payments/status",auth,(q,s)=>s.json({currency:"TZS",providerConnected:false,depositsEnabled:false,withdrawalsEnabled:false,mode:"integration-pending",message:"Connect an approved payment provider and complete compliance checks before enabling real transactions."}));
app.get("/api/payments/history",auth,(q,s)=>s.json({transactions:db.prepare("SELECT id,provider,client_reference,transaction_type,amount_tzs,currency,status,created_at,updated_at FROM payment_transactions WHERE user_id=? ORDER BY id DESC LIMIT 100").all(q.user.sub)}));
let footballDataCache={at:0,events:[]};
app.get("/api/events",async(q,s)=>{
 const apiToken=process.env.FOOTBALL_DATA_API_TOKEN;
 if(!apiToken)return s.json({events:db.prepare("SELECT * FROM events ORDER BY starts_at LIMIT 100").all().map(shape),updatedAt:new Date().toISOString(),liveDataConnected:false,providerConfigured:false,message:"Football data API token is not configured."});
 if(Date.now()-footballDataCache.at<60000)return s.json({events:footballDataCache.events,updatedAt:new Date(footballDataCache.at).toISOString(),liveDataConnected:true,provider:"football-data.org",oddsAvailable:false});
 try{
  const from=new Date().toISOString().slice(0,10),to=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  const response=await fetch("https://api.football-data.org/v4/matches?dateFrom="+from+"&dateTo="+to,{headers:{"X-Auth-Token":apiToken},signal:AbortSignal.timeout(12000)});
  if(!response.ok){const detail=await response.text();console.error("football-data.org API",response.status,detail.slice(0,500));return s.status(response.status===429?503:502).json({error:response.status===403?"API plan does not allow this competition or resource.":response.status===429?"Sports data rate limit reached. Please retry later.":"Sports data provider request failed.",providerStatus:response.status,events:footballDataCache.events});}
  const payload=await response.json();
  const demoMarkets=(eventId)=>{const defs=[
  ["1X2","1x2",[["Home Win",2.25],["Draw",3.20],["Away Win",3.10]]],
  ["Double Chance","double_chance",[["1X",1.35],["12",1.30],["X2",1.55]]],
  ["Both Teams To Score","btts",[["Yes",1.85],["No",1.90]]],
  ["Total Goals Over/Under 2.5","totals",[["Over 2.5",1.95],["Under 2.5",1.85]]],
  ["Correct Score","correct_score",[["1-0",7.50],["2-0",9.00],["2-1",8.50],["1-1",6.50],["0-0",8.00],["0-1",9.00],["1-2",11.00],["0-2",13.00],["2-2",14.00],["Other",18.00]]],
  ["Total Cards","cards",[["Over 3.5",1.85],["Under 3.5",1.90],["Over 4.5",2.35],["Under 4.5",1.55]]],
  ["Corners Total","corners",[["Over 8.5",1.90],["Under 8.5",1.85],["Over 9.5",2.10],["Under 9.5",1.70]]],
  ["Half Time Result","half_time",[["Home",2.80],["Draw",2.00],["Away",3.60]]],
  ["Half Time / Full Time","ht_ft",[["Home / Home",3.60],["Draw / Home",5.50],["Draw / Draw",4.50],["Away / Away",5.00]]],
  ["Team To Score First","first_goal",[["Home",1.85],["No Goal",9.00],["Away",2.10]]],
  ["Win To Nil","win_to_nil",[["Home Yes",3.40],["Away Yes",4.20],["Neither",1.65]]],
  ["Total Goals Odd / Even","odd_even",[["Odd",1.90],["Even",1.90]]]
];return defs.map((d,i)=>({id:-(Number(eventId)*100+i+1),name:d[0],market_type:d[1],active:1,selections:d[2].map((x,j)=>({id:-(Number(eventId)*1000+i*20+j+1),label:x[0],odds:x[1],active:1}))}));};
  const matches=(payload.matches||[]).map(m=>({id:m.id,sport:"Football",competition:m.competition?.name||"Football",home:m.homeTeam?.name||"Home",away:m.awayTeam?.name||"Away",starts_at:m.utcDate,status:["SCHEDULED","TIMED"].includes(m.status)?"upcoming":m.status==="LIVE"||m.status==="IN_PLAY"||m.status==="PAUSED"?"live":m.status==="FINISHED"?"finished":String(m.status||"scheduled").toLowerCase(),home_score:m.score?.fullTime?.home??null,away_score:m.score?.fullTime?.away??null,data_source:"football-data.org",odds_mode:"demo",markets:demoMarkets(m.id)}));
  footballDataCache={at:Date.now(),events:matches};
  return s.json({events:matches,updatedAt:new Date().toISOString(),liveDataConnected:true,provider:"football-data.org",oddsAvailable:false,range:{from,to}});
 }catch(err){console.error("Sports data fetch failed:",err.message);return s.status(502).json({error:"Could not reach football-data.org. Please retry.",events:footballDataCache.events});}
});
app.post("/api/auth/register",async(q,s)=>{
 const {name,phone,pin}=q.body||{};
 const cleanPhone=String(phone||"").replace(/[\\s-]/g,"");
 if(!name||!/^\\+?[0-9]{9,15}$/.test(cleanPhone)||!/^\\d{4}$/.test(String(pin||"")))return s.status(400).json({error:"Weka jina, namba sahihi ya simu na PIN ya tarakimu 4."});
 try{
  const email=cleanPhone.replace(/^\\+/,"")+"@phone.lagosbetmax.invalid";
  const id=db.prepare("INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)").run(name.trim(),email,cleanPhone,await bcrypt.hash(String(pin),12)).lastInsertRowid;
  const u=db.prepare("SELECT id,name,email,phone,role FROM users WHERE id=?").get(id);
  s.status(201).json({token:token(u),user:u});
 }catch{ s.status(409).json({error:"Namba hii ya simu tayari imesajiliwa."}); }
});
app.post("/api/auth/login",async(q,s)=>{
 const identity=String(q.body?.phone||q.body?.email||"").trim().toLowerCase();
 const cleanPhone=identity.replace(/[\\s-]/g,"");
 const u=db.prepare("SELECT * FROM users WHERE phone=? OR email=?").get(cleanPhone,identity);
 const credential=String(q.body?.pin||q.body?.password||"");
 if(!u||!await bcrypt.compare(credential,u.password_hash))return s.status(401).json({error:"Namba ya simu au PIN si sahihi."});
 s.json({token:token(u),user:{id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role}});
});
app.get("/api/me",auth,(q,s)=>s.json({user:db.prepare("SELECT id,name,email,role FROM users WHERE id=?").get(q.user.sub)}));
app.get("/api/wallet",auth,(q,s)=>{const rows=db.prepare("SELECT * FROM wallet_ledger WHERE user_id=? ORDER BY id DESC").all(q.user.sub);s.json({currency:"TZS",balanceTzs:rows.reduce((a,x)=>a+x.amount_tzs,0),realMoneyEnabled:false,ledger:rows})});

app.get("/api/bets/:id/ticket",auth,(q,s)=>{
 const bet=db.prepare("SELECT id,user_id,stake_tzs,combined_odds,potential_return_tzs,actual_return_tzs,state,created_at FROM bets WHERE id=? AND user_id=?").get(Number(q.params.id),q.user.sub);
 if(!bet)return s.status(404).json({error:"Ticket haijapatikana."});
 const items=db.prepare("SELECT event_name,market_name,selection_name,odds FROM bet_items WHERE bet_id=?").all(bet.id);
 const state=String(bet.state||"").toLowerCase();
 const won=state==="won";
 s.json({ticket:{...bet,items,status:won?"WON":state.toUpperCase(),isVerifiedWin:won,payoutTzs:won?Number(bet.actual_return_tzs||0):null}});
});
app.get("/api/bets",auth,(q,s)=>{
 const bets=db.prepare("SELECT * FROM bets WHERE user_id=? ORDER BY id DESC LIMIT 100").all(q.user.sub);
 s.json({bets:bets.map(b=>({...b,items:db.prepare("SELECT event_name,market_name,selection_name,odds FROM bet_items WHERE bet_id=?").all(b.id)}))});
});
app.post("/api/demo-bets",auth,(q,s)=>{
 const stake=Number(q.body?.stakeTzs),items=q.body?.items;
 if(!Number.isSafeInteger(stake)||stake<100||stake>100000000)return s.status(400).json({error:"Stake ya majaribio iwe kati ya TZS 100 na 100,000,000."});
 if(!Array.isArray(items)||items.length<1||items.length>30)return s.status(400).json({error:"Chagua angalau odds moja na zisizidi 30."});
 if(items.some(x=>!x||!x.event||!x.market||!x.label||!Number.isFinite(Number(x.odds))||Number(x.odds)<=1||Number(x.odds)>10000))return s.status(400).json({error:"Kuna selection yenye taarifa au odds zisizo sahihi."});
 const combined=items.reduce((a,x)=>a*Number(x.odds),1);
 if(!Number.isFinite(combined)||combined>100000000)return s.status(400).json({error:"Jumla ya odds imezidi kiwango."});
 try{
  const create=db.transaction(()=>{
   const id=db.prepare("INSERT INTO bets(user_id,stake_tzs,combined_odds,potential_return_tzs,state) VALUES(?,?,?,?, 'demo-recorded')").run(q.user.sub,stake,combined,Math.floor(stake*combined)).lastInsertRowid;
   const add=db.prepare("INSERT INTO bet_items(bet_id,event_name,market_name,selection_name,odds) VALUES(?,?,?,?,?)");
   for(const x of items)add.run(id,String(x.event).slice(0,180),String(x.market).slice(0,100),String(x.label).slice(0,80),Number(x.odds));
   return id;
  });
  const betId=create();return s.status(201).json({ok:true,betId,state:"demo-recorded",potentialReturnTzs:Math.floor(stake*combined)});
 }catch(err){console.error("Demo ticket save failed:",err);return s.status(500).json({error:"Imeshindikana kuhifadhi tiketi ya majaribio."})}
});
app.post("/api/bets",auth,(q,s)=>{
 const stake=Number(q.body?.stakeTzs), items=q.body?.items;
 if(!Number.isSafeInteger(stake)||stake<100||stake>100000000)return s.status(400).json({error:"Stake must be between TZS 100 and TZS 100,000,000."});
 if(!Array.isArray(items)||items.length<1||items.length>30)return s.status(400).json({error:"Choose between 1 and 30 selections."});
 if(process.env.REAL_MONEY_BETTING_ENABLED!=="true")return s.status(503).json({error:"Real-money wagering is currently closed.",wageringEnabled:false});
 const ids=items.map(x=>Number(x.selectionId));
 if(ids.some(x=>!Number.isSafeInteger(x)||x<=0)||new Set(ids).size!==ids.length)return s.status(400).json({error:"Invalid or duplicate selections."});
 const rows=ids.map(id=>db.prepare("SELECT s.id,s.label,s.odds,s.active selection_active,m.id market_id,m.name market_name,m.active market_active,e.id event_id,e.home,e.away,e.starts_at,e.status event_status FROM selections s JOIN markets m ON m.id=s.market_id JOIN events e ON e.id=m.event_id WHERE s.id=?").get(id));
 if(rows.some(x=>!x))return s.status(400).json({error:"One or more selections no longer exist."});
 if(rows.some(x=>!x.selection_active||!x.market_active||x.event_status!=="upcoming"||!Number.isFinite(Date.parse(x.starts_at))||Date.parse(x.starts_at)<=Date.now()))return s.status(409).json({error:"A selection is inactive or its event has started. Refresh the matches and try again."});
 if(new Set(rows.map(x=>x.event_id)).size!==rows.length)return s.status(400).json({error:"Choose only one selection per event."});
 const wallet=db.prepare("SELECT status FROM wallet_accounts WHERE user_id=?").get(q.user.sub);
 if(!wallet||wallet.status!=="active")return s.status(403).json({error:"Your wallet is not enabled for real-money wagering."});
 const balance=db.prepare("SELECT COALESCE(SUM(amount_tzs),0) balance FROM wallet_ledger WHERE user_id=?").get(q.user.sub).balance;
 if(balance<stake)return s.status(400).json({error:"Insufficient wallet balance.",balanceTzs:balance});
 const combined=rows.reduce((a,x)=>a*Number(x.odds),1);
 if(!Number.isFinite(combined)||combined>100000000)return s.status(400).json({error:"Combined odds are outside the permitted limit."});
 const potential=Math.floor(stake*combined);
 try{
  const create=db.transaction(()=>{
   const betId=db.prepare("INSERT INTO bets(user_id,stake_tzs,combined_odds,potential_return_tzs,state) VALUES(?,?,?,?, 'pending')").run(q.user.sub,stake,combined,potential).lastInsertRowid;
   const add=db.prepare("INSERT INTO bet_items(bet_id,event_name,market_name,selection_name,odds) VALUES(?,?,?,?,?)");
   for(const x of rows)add.run(betId,x.home+" vs "+x.away,x.market_name,x.label,x.odds);
   db.prepare("INSERT INTO wallet_ledger(user_id,kind,amount_tzs,reference,note) VALUES(?,'bet_stake',?,?,?)").run(q.user.sub,-stake,"BET-"+betId,"Stake reserved for bet "+betId);
   return betId;
  });
  const betId=create();
  return s.status(201).json({ok:true,betId,stakeTzs:stake,combinedOdds:combined,potentialReturnTzs:potential,state:"pending"});
 }catch(err){console.error("Bet placement failed:",err);return s.status(500).json({error:"Could not place bet. Please try again."})}
});

app.post("/api/admin/events",auth,admin,(q,s)=>{const {sport="Football",competition,home,away,startsAt}=q.body||{};if(!competition||!home||!away||!startsAt)return s.status(400).json({error:"Missing event fields"});const id=db.prepare("INSERT INTO events(sport,competition,home,away,starts_at,data_source) VALUES(?,?,?,?,?,'admin')").run(sport,competition,home,away,new Date(startsAt).toISOString()).lastInsertRowid;s.status(201).json({id})});
app.post("/api/admin/events/:id/markets",auth,admin,(q,s)=>{const {name,type,selections}=q.body||{};if(!name||!type||!Array.isArray(selections)||!selections.length)return s.status(400).json({error:"Invalid market"});const mid=db.prepare("INSERT INTO markets(event_id,name,market_type) VALUES(?,?,?)").run(Number(q.params.id),name,type).lastInsertRowid;const ins=db.prepare("INSERT INTO selections(market_id,label,odds) VALUES(?,?,?)");for(const x of selections){if(!x.label||!Number.isFinite(+x.odds)||+x.odds<=1)return s.status(400).json({error:"Invalid odds"});ins.run(mid,x.label,+x.odds)}s.status(201).json({marketId:mid})});
app.all("/api/payments/*",(q,s)=>s.status(503).json({error:"Payment processing is not connected. No deposits or withdrawals can be accepted yet.",depositsEnabled:false,withdrawalsEnabled:false,providerAdapterReady:true}));

// Admin operations: role checked on every endpoint.
app.get("/api/admin/users",auth,admin,(q,s)=>{
 const rows=db.prepare("SELECT id,name,email,role,created_at FROM users ORDER BY id DESC LIMIT 250").all();
 s.json({users:rows});
});
app.get("/api/admin/transactions",auth,admin,(q,s)=>{
 const rows=db.prepare("SELECT p.*,u.email FROM payment_transactions p JOIN users u ON u.id=p.user_id ORDER BY p.id DESC LIMIT 250").all();
 s.json({transactions:rows});
});
app.get("/api/admin/events",auth,admin,(q,s)=>{
 s.json({events:db.prepare("SELECT * FROM events ORDER BY starts_at LIMIT 300").all().map(shape)});
});
app.patch("/api/admin/events/:id",auth,admin,(q,s)=>{
 const id=Number(q.params.id), old=db.prepare("SELECT * FROM events WHERE id=?").get(id);
 if(!old)return s.status(404).json({error:"Event not found"});
 const allowed=["sport","competition","home","away","starts_at","status","home_score","away_score"];
 const patch={}; for(const k of allowed) if(q.body && Object.prototype.hasOwnProperty.call(q.body,k)) patch[k]=q.body[k];
 if(!Object.keys(patch).length)return s.status(400).json({error:"No editable fields supplied"});
 const sets=Object.keys(patch).map(k=>k+"=?").join(",");
 db.prepare("UPDATE events SET "+sets+",updated_at=CURRENT_TIMESTAMP WHERE id=?").run(...Object.values(patch),id);
 s.json({ok:true,event:db.prepare("SELECT * FROM events WHERE id=?").get(id)});
});
app.post("/api/admin/events/:id/result",auth,admin,(q,s)=>{
 const id=Number(q.params.id), {homeScore,awayScore,status="finished"}=q.body||{};
 if(!Number.isInteger(homeScore)||homeScore<0||!Number.isInteger(awayScore)||awayScore<0||!["finished","postponed","cancelled"].includes(status))return s.status(400).json({error:"Invalid result"});
 db.prepare("UPDATE events SET home_score=?,away_score=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(homeScore,awayScore,status,id);
 s.json({ok:true,message:"Result saved. Automatic settlement is not enabled; review settlement rules before paying winnings."});
});
app.patch("/api/admin/selections/:id",auth,admin,(q,s)=>{
 const odds=Number(q.body?.odds),active=q.body?.active;
 if((!Number.isFinite(odds)||odds<=1||odds>10000)&&typeof active!=="boolean")return s.status(400).json({error:"Supply valid odds or active status"});
 const id=Number(q.params.id);
 if(Number.isFinite(odds)&&odds>1&&odds<=10000)db.prepare("UPDATE selections SET odds=? WHERE id=?").run(odds,id);
 if(typeof active==="boolean")db.prepare("UPDATE selections SET active=? WHERE id=?").run(active?1:0,id);
 s.json({ok:true});
});
app.get("/api/admin/summary",auth,admin,(q,s)=>s.json({
 users:db.prepare("SELECT COUNT(*) n FROM users").get().n,
 events:db.prepare("SELECT COUNT(*) n FROM events").get().n,
 markets:db.prepare("SELECT COUNT(*) n FROM markets").get().n,
 pendingPayments:db.prepare("SELECT COUNT(*) n FROM payment_transactions WHERE status IN ('pending','processing')").get().n,
 completedPayments:db.prepare("SELECT COUNT(*) n FROM payment_transactions WHERE status='successful'").get().n,
 totalDepositsTzs:db.prepare("SELECT COALESCE(SUM(amount_tzs),0) n FROM payment_transactions WHERE transaction_type='deposit' AND status='successful'").get().n,
 wageringEnabled:false,liveSportsDataConnected:false
}));

app.use(express.static(path.join(__dirname,"public")));app.get("*",(q,s)=>s.sendFile(path.join(__dirname,"public","index.html")));app.listen(PORT,()=>console.log("LagosBetMax v2 on "+PORT));
