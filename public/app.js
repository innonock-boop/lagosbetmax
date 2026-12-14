const $=s=>document.querySelector(s);let token=localStorage.getItem("lb_token")||"",events=[],slip=[],matchMode="upcoming",searchTerm="",sportMode="Football",lang=localStorage.getItem("lb_lang")||"sw",theme=localStorage.getItem("lb_theme")||"dark";
const words={sw:{football:"Football",welcome:"KARIBU LAGOSBETMAX",tagline:"Fuata mechi, angalia masoko na fuatilia matokeo.",viewMatches:"Angalia mechi",platformTitle:"Taarifa za mfumo",platformText:"Mechi na odds rasmi zinahitaji mtoa data aliyeunganishwa. Huduma za fedha zitafunguliwa baada ya idhini zinazohitajika.",upcoming:"Mechi zinazofuata",refresh:"Sasisha",account:"Akaunti",responsible:"Cheza kwa uwajibikaji",betSlip:"Bet slip",placeBet:"Weka dau"},en:{football:"Football",welcome:"WELCOME TO LAGOSBETMAX",tagline:"Follow fixtures, explore markets and track results.",viewMatches:"View matches",platformTitle:"Platform information",platformText:"Official fixtures and odds require a connected data provider. Financial services require the necessary approvals.",upcoming:"Upcoming matches",refresh:"Refresh",account:"Account",responsible:"Play responsibly",betSlip:"Bet slip",placeBet:"Place bet"}};
function tr(k){return words[lang][k]||k}function prefs(){document.body.classList.toggle("light",theme==="light");document.querySelectorAll("[data-i18n]").forEach(e=>e.textContent=tr(e.dataset.i18n));localStorage.setItem("lb_lang",lang);localStorage.setItem("lb_theme",theme)}
async function api(url,opts={}){const h={"Content-Type":"application/json",...(opts.headers||{})};if(token)h.Authorization="Bearer "+token;const r=await fetch(url,{...opts,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Request failed");return d}
function money(n){return "TZS "+Number(n||0).toLocaleString("en-US")}function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function buildVirtualFixtures(){
 const clubs=["Harbor City FC","Mountain Rovers","Lakeside United","Metro Stars","Coastal Rangers","Royal Falcons","Greenfield Athletic","Capital Lions","Thunder FC","Golden Valley","Eastside Wanderers","Bluewave SC","Redbridge Town","Sunrise FC"];
 const now=new Date(),out=[];
 for(let i=0;i<14;i++){
  const day=new Date(now);day.setDate(now.getDate()+Math.floor(i/2));day.setHours(i%2?19:15,30,0,0);
  const home=clubs[i],away=clubs[(i+5)%clubs.length],id=-(7000+i);
  const mk=(n,t,vals,j)=>({id:id*100-j,name:n,market_type:t,active:1,selections:vals.map((v,k)=>({id:id*1000-j*10-k,label:v[0],odds:v[1],active:1}))});
  out.push({id,sport:"Football",competition:"WEEK 1 · VIRTUAL LEAGUE",home,away,starts_at:day.toISOString(),status:"upcoming",data_source:"fictional-week-1",odds_mode:"demo",markets:[
   mk("Match Result (1X2)","1x2",[["1",2.15+(i%3)*.12],["X",3.10+(i%2)*.18],["2",3.05+(i%4)*.14]],1),
   mk("Double Chance","double_chance",[["1X",1.32],["12",1.29],["X2",1.55]],2),
   mk("Both Teams To Score","btts",[["Yes",1.82+(i%3)*.07],["No",1.91+(i%2)*.06]],3),
   mk("Over/Under 2.5","totals",[["Over 2.5",1.88+(i%4)*.08],["Under 2.5",1.84+(i%3)*.07]],4),
   mk("Half Time Result","half_time",[["1",2.65],["X",2.02],["2",3.40]],5),
   mk("Total Corners 8.5","corners",[["Over 8.5",1.90],["Under 8.5",1.88]],6),
   mk("Total Cards 3.5","cards",[["Over 3.5",1.86],["Under 3.5",1.89]],7)
  ]});
 }
 const romeNorteClubs=["Rome Norte FC","Norte United","Roma District SC","Capital Norte","Norte Rangers","Royal Roma"];
 for(let i=0;i<3;i++){
  const day=new Date(now);day.setDate(now.getDate()+Math.floor(i/2));day.setHours(i%2?21:17,0,0,0);
  const id=-(8100+i),home=romeNorteClubs[i*2],away=romeNorteClubs[i*2+1];
  const mk=(n,t,vals,j)=>({id:id*100-j,name:n,market_type:t,active:1,selections:vals.map((v,k)=>({id:id*1000-j*10-k,label:v[0],odds:v[1],active:1}))});
  out.push({id,sport:"Football",competition:"ROME NORTE · VIRTUAL LEAGUE",home,away,starts_at:day.toISOString(),status:"upcoming",data_source:"fictional-rome-norte",odds_mode:"demo",markets:[
   mk("Match Result (1X2)","1x2",[["1",2.10+i*.10],["X",3.20],["2",3.15+i*.08]],1),
   mk("Double Chance","double_chance",[["1X",1.34],["12",1.30],["X2",1.58]],2),
   mk("Both Teams To Score","btts",[["Yes",1.85],["No",1.90]],3),
   mk("Total Corners 8.5","corners",[["Over 8.5",1.91],["Under 8.5",1.87]],4),
   mk("Correct Score","correct_score",[["1-0",7.50],["1-1",6.50],["2-1",8.00],["0-1",8.50],["2-0",9.00]],5)
  ]});
 }
 const mratnKickoff=new Date(2026,11,15,16,0,0);
 const mratnId=-8200,mratnMk=(n,t,vals,j)=>({id:mratnId*100-j,name:n,market_type:t,active:1,selections:vals.map((v,k)=>({id:mratnId*1000-j*10-k,label:v[0],odds:v[1],active:1}))});
 out.push({id:mratnId,sport:"Football",competition:"MRATN U17 · INDEPENDENT VIRTUAL FIXTURE",home:"Mratn U17",away:"Botin U17",starts_at:mratnKickoff.toISOString(),status:"upcoming",data_source:"fictional-rome-norte",odds_mode:"demo",markets:[
  mratnMk("Match Result (1X2)","1x2",[["1",2.10],["X",3.20],["2",3.15]],1),
  mratnMk("Double Chance","double_chance",[["1X",1.34],["12",1.30],["X2",1.58]],2),
  mratnMk("Both Teams To Score","btts",[["Yes",1.85],["No",1.90]],3),
  mratnMk("Total Corners 8.5","corners",[["Over 8.5",1.91],["Under 8.5",1.87]],4),
  mratnMk("Correct Score","correct_score",[["1-0",7.50],["1-1",6.50],["2-1",8.00],["0-1",8.50],["2-0",9.00]],5)
 ]});
 return out;
}
function marketHTML(e,m){if(!m)return "";const cs=m.market_type==="correct_score";return `<section class="market-card"><div class="market-title"><span>${esc(m.name)}</span><span>${m.selections.length}</span></div><div class="${cs?"correct-grid":"odds"}">${m.selections.map(s=>`<button class="odd ${slip.some(x=>x.selectionId===s.id)?"selected":""}" data-selection="${s.id}" data-demo="${e.odds_mode==="demo"?"true":"false"}" data-label="${esc(s.label)}" data-odds="${s.odds}" data-event="${esc(e.home+" vs "+e.away)}" data-market="${esc(m.name)}"><span>${esc(s.label)}</span><b>${Number(s.odds).toFixed(2)}</b></button>`).join("")}</div></section>`}
function bindOdds(){document.querySelectorAll(".odd").forEach(b=>b.onclick=()=>{const id=+b.dataset.selection;slip=slip.some(x=>x.selectionId===id)?slip.filter(x=>x.selectionId!==id):[...slip,{selectionId:id,label:b.dataset.label,odds:+b.dataset.odds,event:b.dataset.event,market:b.dataset.market,demo:b.dataset.demo==="true"}];renderSlip();render()})}
function render(){
 const list=$("#matchList");
 const filtered=events.filter(e=>(matchMode==="live"?e.status==="live":e.status!=="live")&&(sportMode==="Football"||String(e.sport||"").toLowerCase()===sportMode.toLowerCase())&&(!searchTerm||(e.home+" "+e.away+" "+e.competition).toLowerCase().includes(searchTerm)));
 if(!filtered.length){list.innerHTML='<div class="loading">Hakuna mechi zilizopatikana kwa sasa.</div>';return}
 const groups=new Map();filtered.forEach(e=>{const k=e.competition||"Football";if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e)});
 list.innerHTML=[...groups.entries()].map(([league,matches])=>`<section class="league-group"><div class="league-heading"><span class="league-flag">⚽</span><span>${esc(league.toUpperCase())}</span><span class="league-count">${matches.length}</span></div>${matches.map(e=>`<article class="match-card"><div class="match-meta"><span>${esc(e.data_source==="football-data.org"?"FOOTBALL":e.data_source||"SPORTS")}</span><span>${new Date(e.starts_at).toLocaleString()}</span></div><div class="match-hero"><div class="match-teams"><div class="team">${esc(e.home)}</div><div class="versus">VS</div><div class="team">${esc(e.away)}</div></div><div class="match-facts"><div>KICK-OFF<b>${new Date(e.starts_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</b></div><div>STATUS<b>${esc(e.status||"Upcoming")}</b></div><div>MARKETS<b>${e.markets?.length||0}</b></div></div></div>${e.markets?.length?`<div class="markets-list">${e.markets.map(m=>marketHTML(e,m)).join("")}</div>`:`<div class="market-content">Ratiba imethibitishwa · Odds hazipatikani bado</div>`}</article>`).join("")}</section>`).join("");
 bindOdds();
}
function renderSlip(){const mult=slip.reduce((a,x)=>a*x.odds,1),stake=Math.max(0,+$("#stake").value||0),demo=slip.some(x=>x.demo);$("#slipCount").textContent=slip.length;$("#slipItems").textContent=slip.length?slip.map(x=>`${x.event}: ${x.label}`).join(" · ")+(demo?" · VIRTUAL ODDS":""):"Chagua odds ili kuanza";$("#potential").textContent=money(Math.floor(mult*stake));$("#placeBet").disabled=!slip.length||stake<100;$("#placeBet").textContent=demo?"Tengeneza tiketi":"Weka dau"}
async function load(){const fallback=buildVirtualFixtures();try{const d=await api("/api/events");events=[...(Array.isArray(d.events)?d.events:[]),...fallback];$("#dataStatus").textContent=d.liveDataConnected?"FIXTURES + VIRTUAL MARKETS":"VIRTUAL FIXTURES · ODDS ZA MFANO";render()}catch(e){events=fallback;$("#dataStatus").textContent="OFFLINE · VIRTUAL FIXTURES";render();const note=document.querySelector(".notice span");if(note)note.textContent="Tuna tatizo la kuwasiliana na server. Mechi zinazoonekana ni za mfano tu; jaribu Sasisha baadaye."}}$("#refreshBtn").onclick=load;setInterval(load,30000);$("#stake").oninput=renderSlip;
$("#matchSearch").oninput=e=>{searchTerm=e.target.value.toLowerCase().trim();render()};
$("#upcomingFilter").onclick=()=>{matchMode="upcoming";$("#upcomingFilter").classList.add("active");$("#liveFilter").classList.remove("active");render()};
$("#liveFilter").onclick=()=>{matchMode="live";$("#liveFilter").classList.add("active");$("#upcomingFilter").classList.remove("active");render()};
$("#searchFocus").onclick=()=>{$("#matchSearch").focus();$("#matchSearch").scrollIntoView({behavior:"smooth"})};
document.querySelectorAll(".sports button").forEach((btn,i)=>btn.onclick=()=>{document.querySelectorAll(".sports button").forEach(x=>x.classList.remove("active"));btn.classList.add("active");if(i===5){$("#casinoPanel").hidden=false;$("#matches").hidden=true;$("#casinoPanel").scrollIntoView({behavior:"smooth"});renderCasino();return}$("#casinoPanel").hidden=true;$("#matches").hidden=false;sportMode="Football";render();$("#matches").scrollIntoView({behavior:"smooth"})});
$("#registerFocus").onclick=()=>{closePanels();$("#accountPanel").hidden=false;$("#accountPanel").classList.add("open");$("#regName").focus();$("#accountPanel").scrollIntoView({behavior:"smooth",block:"start"});setBottomActive("bottomMe")};
function setBottomActive(id){document.querySelectorAll(".bottom-nav button").forEach(b=>b.classList.toggle("active",b.id===id))}
function closePanels(){["accountPanel","betsPanel","ticketPanel"].forEach(id=>{const p=$("#"+id);if(p){p.classList.remove("open");p.hidden=true}})}
function goGames(){closePanels();$("#casinoPanel").hidden=true;$("#matches").hidden=false;$("#matchList").hidden=false;$("#matches").scrollIntoView({behavior:"smooth",block:"start"});setBottomActive("bottomGames")}
$("#bottomHome").onclick=()=>{closePanels();window.scrollTo({top:0,behavior:"smooth"});setBottomActive("bottomHome")};
$("#bottomGames").onclick=goGames;
$("#bottomBet").onclick=()=>{$("#slipBar").classList.toggle("expanded");setBottomActive("bottomBet");if($("#slipBar").classList.contains("expanded"))$("#stake").focus()};

async function showBets(){if(!token){$("#accountPanel").classList.add("open");$("#authMessage").textContent="Ingia kwanza kuona tiketi zako.";return}$("#betsPanel").hidden=false;$("#betsPanel").classList.add("open");$("#betsPanel").scrollIntoView({behavior:"smooth"});$("#betsList").innerHTML='<p class="muted">Inapakia tiketi...</p>';try{const d=await api("/api/bets");const bets=d.bets||[];$("#betsList").innerHTML=bets.length?bets.map(b=>'<article class="match-card"><div class="match-meta"><b>TICKET #'+b.id+'</b><span>'+new Date(b.created_at).toLocaleString()+'</span></div><p>Stake: '+money(b.stake_tzs)+' · Odds: '+Number(b.combined_odds).toFixed(2)+'</p><p>Possible return: '+money(b.potential_return_tzs)+'</p><b>Status: '+esc(b.state==='demo-recorded'?'VIRTUAL · NOT A CASH WAGER':b.state)+'</b><div>'+(b.items||[]).map(i=>'<p class="muted">'+esc(i.event_name)+' · '+esc(i.market_name)+': '+esc(i.selection_name)+' @ '+i.odds+'</p>').join('')+'</div><button class="open-ticket" data-ticket="'+b.id+'">OPEN TICKET</button> <button class="share-ticket" data-ticket="'+b.id+'">SHARE TICKET</button></article>').join(''):'<p class="muted">Bado huna tiketi.</p>';document.querySelectorAll(".open-ticket").forEach(btn=>btn.onclick=()=>openTicket(btn.dataset.ticket));document.querySelectorAll(".share-ticket").forEach(btn=>btn.onclick=()=>{const bet=bets.find(x=>x.id==btn.dataset.ticket);const msg="LagosBetMax ticket #"+bet.id+" | Stake "+money(bet.stake_tzs)+" | Odds "+Number(bet.combined_odds).toFixed(2)+" | Status "+bet.state;if(navigator.share)navigator.share({text:msg}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(msg).then(()=>alert("Ticket details copied."));});}catch(e){$("#betsList").textContent=e.message}}
async function openTicket(id){try{const d=await api("/api/bets/"+id+"/ticket"),t=d.ticket;const p=$("#ticketPanel");p.hidden=false;p.classList.add("open");$("#ticketContent").innerHTML='<div class="ticket-paper"><div class="ticket-brand">LAGOS<span>BETMAX</span></div><h3>OPEN TICKET #'+t.id+'</h3><p class="ticket-state">VIRTUAL TICKET · '+esc(t.state==="demo-recorded"?"VIRTUAL · NOT A CASH WAGER":t.status)+'</p><p>Created: '+new Date(t.created_at).toLocaleString()+'</p><hr>'+t.items.map(i=>'<p><b>'+esc(i.event_name)+'</b><br>'+esc(i.market_name)+' · '+esc(i.selection_name)+' <b>@ '+Number(i.odds).toFixed(2)+'</b></p>').join('')+'<hr><p>Stake: <b>'+money(t.stake_tzs)+'</b></p><p>Total odds: <b>'+Number(t.combined_odds).toFixed(2)+'</b></p><p>Possible return: <b>'+money(t.potential_return_tzs)+'</b></p><small>Virtual ticket only. No real money is wagered and no cash winnings are payable.</small></div><button id="shareOpenTicket" class="cta">SHARE TICKET</button>';$("#shareOpenTicket").onclick=()=>{const msg="LagosBetMax OPEN TICKET #"+t.id+" | "+t.items.map(i=>i.event_name+" "+i.selection_name+" @"+i.odds).join(" | ")+" | Stake "+money(t.stake_tzs)+" | Odds "+Number(t.combined_odds).toFixed(2)+" | Possible return "+money(t.potential_return_tzs)+" | VIRTUAL ONLY · NO CASH WAGER";if(navigator.share)navigator.share({text:msg}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(msg).then(()=>alert("Ticket copied."));};p.scrollIntoView({behavior:"smooth"});}catch(e){alert(e.message)}}
$("#closeTicket").onclick=()=>{$("#ticketPanel").hidden=true;$("#ticketPanel").classList.remove("open")};
$("#bottomBets").onclick=()=>{closePanels();setBottomActive("bottomBets");showBets()};$("#closeBets").onclick=()=>{$("#betsPanel").classList.remove("open");$("#betsPanel").hidden=true};
$("#bottomMe").onclick=()=>{closePanels();$("#accountPanel").hidden=false;$("#accountPanel").classList.add("open");$("#accountPanel").scrollIntoView({behavior:"smooth",block:"start"});setBottomActive("bottomMe")};
$("#placeBet").onclick=async()=>{if(!token){$("#accountPanel").hidden=false;$("#accountPanel").classList.add("open");$("#authMessage").textContent="Ingia au jisajili kwanza ili kuhifadhi tiketi.";return}try{const d=await api("/api/demo-bets",{method:"POST",body:JSON.stringify({stakeTzs:+$("#stake").value,items:slip})});slip=[];renderSlip();render();await showBets();openTicket(d.betId)}catch(e){alert(e.message)}};
$("#accountBtn").onclick=e=>{e.preventDefault();closePanels();$("#accountPanel").hidden=false;$("#accountPanel").classList.add("open");$("#accountPanel").scrollIntoView({behavior:"smooth",block:"start"});setBottomActive("bottomMe")};$("#closeAccount").onclick=()=>{$("#accountPanel").classList.remove("open");$("#accountPanel").hidden=true};
async function refreshUser(){const adminLink=$("#adminLink");if(!token){if(adminLink)adminLink.hidden=true;return}try{const d=await api("/api/me"),w=await api("/api/wallet");$("#authForms").hidden=true;$("#userInfo").hidden=false;$("#userName").textContent=d.user.name+" · "+d.user.email;$("#walletInfo").textContent="Wallet: "+money(w.balanceTzs);if(adminLink)adminLink.hidden=d.user.role!=="admin"}catch{token="";localStorage.removeItem("lb_token");if(adminLink)adminLink.hidden=true}}
$("#loginBtn").onclick=async()=>{try{const d=await api("/api/auth/login",{method:"POST",body:JSON.stringify({phone:$("#loginPhone").value,pin:$("#loginPin").value})});token=d.token;localStorage.setItem("lb_token",token);await refreshUser();$("#authMessage").textContent="Signed in."}catch(e){$("#authMessage").textContent=e.message}};
$("#registerBtn").onclick=async()=>{const pin=$("#regPin").value,confirm=$("#regPinConfirm").value;if(!/^\d{4}$/.test(pin)){$("#authMessage").textContent="PIN iwe na tarakimu 4.";return}if(pin!==confirm){$("#authMessage").textContent="PIN hazifanani. Hakiki tena.";return}try{const d=await api("/api/auth/register",{method:"POST",body:JSON.stringify({name:$("#regName").value,phone:$("#regPhone").value,pin})});token=d.token;localStorage.setItem("lb_token",token);await refreshUser();$("#authMessage").textContent="Account created."}catch(e){$("#authMessage").textContent=e.message}};
$("#logoutBtn").onclick=()=>{token="";localStorage.removeItem("lb_token");$("#authForms").hidden=false;$("#userInfo").hidden=true};

let casinoCredits=Number(localStorage.getItem("lb_casino_credits")||1000),casinoGame="aviator";
function saveCredits(){localStorage.setItem("lb_casino_credits",String(casinoCredits))}
function renderCasino(){
 const g=$("#casinoGame");if(!g)return;
 const common='<div class="casino-balance">VIRTUAL BALANCE <b>'+casinoCredits.toLocaleString()+' credits</b></div><label class="casino-stake">Bet amount <input id="casinoStake" type="number" min="10" max="10000" step="10" value="50"></label>';
 const views={
 aviator:common+'<div class="aviator-screen"><div class="plane">✈</div><div id="aviatorMultiplier">1.00×</div><small id="aviatorStatus">READY FOR TAKEOFF</small></div><button id="casinoPlay" class="casino-action">START FLIGHT</button><p class="muted">Multiplier na matokeo ni ya kubahatisha kwa majaribio tu.</p>',
 dice:common+'<div class="casino-instructions">Chagua matokeo ya kete. Ukipata namba uliyochagua, credits huongezeka kwa mfano wa 5×.</div><select id="diceChoice"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select><div id="casinoResult"></div><button id="casinoPlay" class="casino-action">ROLL DICE</button>',
 mines:common+'<p class="casino-instructions">Chagua kigae kimoja. Alama ya 💎 ni ushindi wa majaribio; 💣 ni kupoteza dau la virtual credits.</p><div class="mines-grid">'+Array.from({length:9},(_,i)=>'<button class="mine-tile" data-tile="'+i+'">?</button>').join("")+'</div><p class="muted">Gusa kigae kimoja kucheza round ya majaribio.</p><div id="casinoResult"></div>',
 plinko:common+'<div class="plinko-board">🔵<div>1×　0.5×　2×　0×　5×　0.5×　1×</div></div><button id="casinoPlay" class="casino-action">DROP BALL</button><div id="casinoResult"></div>',
 roulette:common+'<div class="roulette-wheel">🎡</div><select id="rouletteChoice"><option value="red">Red</option><option value="black">Black</option><option value="green">Green</option></select><button id="casinoPlay" class="casino-action">SPIN ROULETTE</button><div id="casinoResult"></div>'
 };
 g.innerHTML=views[casinoGame];
 const stake=()=>Math.max(0,Math.floor(Number($("#casinoStake")?.value||0)));
 const play=()=>{
  const bet=stake();if(bet<10||bet>10000){$("#casinoResult")&&($("#casinoResult").textContent="Weka dau kati ya 10 na 10,000 credits.");return}
  if(bet>casinoCredits){$("#casinoResult")&&($("#casinoResult").textContent="Virtual credits hazitoshi.");return}
  casinoCredits-=bet;let won=0,msg="";
  if(casinoGame==="aviator"){const crash=1+Math.random()*5,shown=Math.max(1,Math.floor(crash*100)/100);won=shown>=1.8?Math.floor(bet*1.8):0;msg="Crash at "+shown.toFixed(2)+"× · "+(won?"Virtual win "+won:"Round lost");$("#aviatorMultiplier").textContent=shown.toFixed(2)+"×";$("#aviatorStatus").textContent="FLIGHT ENDED";}
  if(casinoGame==="dice"){const result=1+Math.floor(Math.random()*6),choice=Number($("#diceChoice").value);won=result===choice?bet*5:0;msg="Dice: "+result+" · "+(won?"You won "+won+" credits":"No win");}
  if(casinoGame==="mines"){const tile=Math.floor(Math.random()*9);document.querySelectorAll(".mine-tile").forEach((b,i)=>{b.textContent=i===tile?"💣":"💎";b.disabled=true});won=tile===0?0:Math.floor(bet*1.5);msg=won?"Virtual win "+won+" credits":"Mine hit · round lost";}
  if(casinoGame==="plinko"){const mult=[0,0.5,1,2,5,0.5,1][Math.floor(Math.random()*7)];won=Math.floor(bet*mult);msg="Ball landed: "+mult+"× · "+(won?"Return "+won+" credits":"No return");}
  if(casinoGame==="roulette"){const result=["red","black","green"][Math.floor(Math.random()*3)],choice=$("#rouletteChoice").value;won=result===choice?bet*(result==="green"?10:2):0;msg="Result: "+result.toUpperCase()+" · "+(won?"Virtual win "+won+" credits":"No win");}
  casinoCredits+=won;saveCredits();renderCasino();const res=$("#casinoResult");if(res)res.textContent=msg;
 };
 $("#casinoPlay")?.addEventListener("click",play);
 document.querySelectorAll(".mine-tile").forEach(b=>b.onclick=()=>{const bet=stake();if(bet<10||bet>10000||bet>casinoCredits){$("#casinoResult").textContent="Weka dau sahihi na uhakikishe credits zinatosha.";return}document.querySelectorAll(".mine-tile").forEach(x=>x.disabled=true);const mine=Math.floor(Math.random()*9);b.textContent=Number(b.dataset.tile)===mine?"💣":"💎";casinoCredits-=bet;if(Number(b.dataset.tile)!==mine)casinoCredits+=Math.floor(bet*1.5);saveCredits();$("#casinoResult").textContent=Number(b.dataset.tile)===mine?"Mine hit · round lost":"Virtual win · credits added";});
 document.querySelectorAll(".casino-tabs button").forEach(b=>{b.classList.toggle("active",b.dataset.game===casinoGame);b.onclick=()=>{casinoGame=b.dataset.game;renderCasino()}});
}

prefs();load();refreshUser();renderSlip();if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
// PWA installation: Android/desktop install prompt and iOS Add-to-Home-Screen guidance.
let deferredInstallPrompt=null;
const installBtn=document.querySelector("#installAppBtn");
const iosInfoBtn=document.querySelector("#iosInstallInfoBtn");
const installHelp=document.querySelector("#installHelp");
window.addEventListener("beforeinstallprompt",event=>{
 event.preventDefault();deferredInstallPrompt=event;
 if(installBtn){installBtn.hidden=false;installBtn.textContent="⬇ Install App";}
});
if(installBtn)installBtn.addEventListener("click",async()=>{
 if(!deferredInstallPrompt){
  installHelp.textContent="Kama kitufe hakifunguki, fungua menyu ya browser kisha chagua Install app au Add to Home screen.";
  return;
 }
 deferredInstallPrompt.prompt();
 const choice=await deferredInstallPrompt.userChoice;
 installHelp.textContent=choice.outcome==="accepted"?"LagosBetMax inaanza kusakinishwa.":"Umeahirisha installation; unaweza kujaribu tena baadaye.";
 deferredInstallPrompt=null;installBtn.hidden=true;
});
if(iosInfoBtn)iosInfoBtn.addEventListener("click",()=>{
 installHelp.textContent="iPhone: fungua LagosBetMax kwenye Safari, gusa kitufe cha Share (mraba wenye mshale juu), chagua Add to Home Screen, kisha gusa Add.";
});
window.addEventListener("appinstalled",()=>{
 if(installHelp)installHelp.textContent="LagosBetMax imeongezwa kwenye simu yako.";
 if(installBtn)installBtn.hidden=true;
});
