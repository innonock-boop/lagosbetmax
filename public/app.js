const $=s=>document.querySelector(s);let token=localStorage.getItem("lb_token")||"",events=[],slip=[],lang=localStorage.getItem("lb_lang")||"sw",theme=localStorage.getItem("lb_theme")||"dark";
const words={sw:{football:"Football",welcome:"KARIBU LAGOSBETMAX",tagline:"Fuata mechi, angalia masoko na fuatilia matokeo.",viewMatches:"Angalia mechi",demoTitle:"Taarifa za mfumo",demoText:"Mechi na odds zitaonekana baada ya kuunganisha mtoa data rasmi. Huduma za fedha zitafunguliwa baada ya idhini zinazohitajika.",upcoming:"Mechi zinazofuata",refresh:"Sasisha",account:"Akaunti",responsible:"Cheza kwa uwajibikaji",betSlip:"Bet slip",demoBet:"Weka dau"},en:{football:"Football",welcome:"WELCOME TO LAGOSBETMAX",tagline:"Follow fixtures, explore markets and track results.",viewMatches:"View matches",demoTitle:"Platform information",demoText:"Fixtures and odds will appear after the official data provider is connected. Financial services require the necessary approvals.",upcoming:"Upcoming matches",refresh:"Refresh",account:"Account",responsible:"Play responsibly",betSlip:"Bet slip",demoBet:"Place bet"}};
function tr(k){return words[lang][k]||k}function prefs(){document.body.classList.toggle("light",theme==="light");$("#langBtn").textContent=lang==="sw"?"EN":"SW";$("#themeBtn").textContent=theme==="dark"?"☀":"☾";document.querySelectorAll("[data-i18n]").forEach(e=>e.textContent=tr(e.dataset.i18n));localStorage.setItem("lb_lang",lang);localStorage.setItem("lb_theme",theme)}
$("#langBtn").onclick=()=>{lang=lang==="sw"?"en":"sw";prefs()};$("#themeBtn").onclick=()=>{theme=theme==="dark"?"light":"dark";prefs()};
async function api(url,opts={}){const h={"Content-Type":"application/json",...(opts.headers||{})};if(token)h.Authorization="Bearer "+token;const r=await fetch(url,{...opts,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Request failed");return d}
function money(n){return "TZS "+Number(n||0).toLocaleString("en-US")}function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function marketHTML(e,m){if(!m)return "";const cs=m.market_type==="correct_score";return `<div class="market-title"><span>${esc(m.name)}</span><span>${m.selections.length} options</span></div><div class="${cs?"correct-grid":"odds"}">${m.selections.map(s=>`<button class="odd ${slip.some(x=>x.selectionId===s.id)?"selected":""}" data-selection="${s.id}" data-label="${esc(s.label)}" data-odds="${s.odds}" data-event="${esc(e.home+" vs "+e.away)}" data-market="${esc(m.name)}"><span>${esc(s.label)}</span><b>${Number(s.odds).toFixed(2)}</b></button>`).join("")}</div>`}
function bindOdds(){document.querySelectorAll(".odd").forEach(b=>b.onclick=()=>{const id=+b.dataset.selection;slip=slip.some(x=>x.selectionId===id)?slip.filter(x=>x.selectionId!==id):[...slip,{selectionId:id,label:b.dataset.label,odds:+b.dataset.odds,event:b.dataset.event,market:b.dataset.market}];renderSlip();render()})}
function render(){const list=$("#matchList");if(!events.length){list.innerHTML='<div class="loading">Hakuna mechi zilizopatikana kwa kipindi hiki. Bonyeza Sasisha baadaye.</div>';return}list.innerHTML=events.map(e=>`<article class="match-card"><div class="match-meta"><span>${esc(e.competition)} · ${e.data_source==="football-data.org"?"FOOTBALL-DATA.ORG":e.data_source==="sample"?"SAMPLE":"PROVIDER"}</span><span>${new Date(e.starts_at).toLocaleString()}</span></div><div class="teams"><div class="team">${esc(e.home)}</div><div class="versus">VS</div><div class="team">${esc(e.away)}</div></div>${e.markets?.length?`<div class="market-tabs">${e.markets.map((m,i)=>`<button class="${i===0?"active":""}" data-market="${m.id}" data-event="${e.id}">${esc(m.name)}</button>`).join("")}</div><div id="market-${e.id}" class="market-content">${marketHTML(e,e.markets[0])}</div>`:`<div class="market-content">${e.status==="finished"?"Mechi imekamilika":e.status==="live"?"Mechi inaendelea":"Ratiba imethibitishwa · Odds hazipatikani bado"}</div>`}</article>`).join("");list.querySelectorAll(".market-tabs button").forEach(b=>b.onclick=()=>{b.parentElement.querySelectorAll("button").forEach(x=>x.classList.remove("active"));b.classList.add("active");const e=events.find(x=>x.id==b.dataset.event),m=e.markets.find(x=>x.id==b.dataset.market);$("#market-"+e.id).innerHTML=marketHTML(e,m);bindOdds()});bindOdds()}
function renderSlip(){const mult=slip.reduce((a,x)=>a*x.odds,1),stake=Math.max(0,+$("#stake").value||0);$("#slipCount").textContent=slip.length;$("#slipItems").textContent=slip.length?slip.map(x=>`${x.event}: ${x.label}`).join(" · "):"Chagua odds ili kuanza";$("#potential").textContent=money(Math.floor(mult*stake));$("#placeBet").disabled=!slip.length||stake<100}
async function load(){try{const d=await api("/api/events");events=d.events||[];$("#dataStatus").textContent=d.liveDataConnected?"FOOTBALL DATA · FIXTURES":"DATA PROVIDER NOT CONNECTED";render()}catch(e){$("#dataStatus").textContent="DATA CONNECTION ISSUE";$("#matchList").textContent=e.message}}$("#refreshBtn").onclick=load;setInterval(load,30000);$("#stake").oninput=renderSlip;
$("#placeBet").onclick=async()=>{if(!token){$("#accountPanel").classList.add("open");$("#authMessage").textContent="Sign in or register first.";return}try{const d=await api("/api/bets",{method:"POST",body:JSON.stringify({stakeTzs:+$("#stake").value,items:slip})});alert(d.message||("Dau limepokelewa. Bet ID: #"+d.betId+" | Potential return: "+money(d.potentialReturnTzs)));slip=[];renderSlip();render();await refreshUser()}catch(e){alert(e.message)}};
$("#accountBtn").onclick=()=>$("#accountPanel").classList.toggle("open");$("#closeAccount").onclick=()=>$("#accountPanel").classList.remove("open");
async function refreshUser(){if(!token)return;try{const d=await api("/api/me"),w=await api("/api/wallet");$("#authForms").hidden=true;$("#userInfo").hidden=false;$("#userName").textContent=d.user.name+" · "+d.user.email;$("#walletInfo").textContent="Wallet: "+money(w.balanceTzs)}catch{token="";localStorage.removeItem("lb_token")}}
$("#loginBtn").onclick=async()=>{try{const d=await api("/api/auth/login",{method:"POST",body:JSON.stringify({email:$("#loginEmail").value,password:$("#loginPassword").value})});token=d.token;localStorage.setItem("lb_token",token);await refreshUser();$("#authMessage").textContent="Signed in."}catch(e){$("#authMessage").textContent=e.message}};
$("#registerBtn").onclick=async()=>{try{const d=await api("/api/auth/register",{method:"POST",body:JSON.stringify({name:$("#regName").value,email:$("#regEmail").value,password:$("#regPassword").value})});token=d.token;localStorage.setItem("lb_token",token);await refreshUser();$("#authMessage").textContent="Account created."}catch(e){$("#authMessage").textContent=e.message}};
$("#logoutBtn").onclick=()=>{token="";localStorage.removeItem("lb_token");$("#authForms").hidden=false;$("#userInfo").hidden=true};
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
