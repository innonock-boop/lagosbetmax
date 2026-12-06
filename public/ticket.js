const $=s=>document.querySelector(s);let ticket=null;
function money(v){return "TSH "+Number(v||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function shareText(t){return ["LAGOSBETMAX — "+t.status,"Bet ID: #"+t.id,"Odds: "+Number(t.combined_odds).toFixed(2),"Stake: "+money(t.stake_tzs),"Payout: "+money(t.payoutTzs),...t.items.map(x=>x.event_name+" | "+x.market_name+": "+x.selection_name+" @ "+x.odds)].join("\n")}
async function shareNative(){if(!ticket?.isVerifiedWin)return;const text=shareText(ticket),url=location.href;if(navigator.share){try{await navigator.share({title:"LagosBetMax Winning Ticket",text,url});return}catch(e){if(e.name==="AbortError")return}}try{await navigator.clipboard.writeText(text+"\n"+url);alert("Maelezo ya ticket yamenakiliwa. Unaweza kuyabandike WhatsApp.")}catch{window.open("https://wa.me/?text="+encodeURIComponent(text+"\n"+url),"_blank","noopener,noreferrer")}}
function shareWhatsApp(){if(!ticket?.isVerifiedWin)return;window.open("https://wa.me/?text="+encodeURIComponent(shareText(ticket)+"\n"+location.href),"_blank","noopener,noreferrer")}
async function load(){const id=new URLSearchParams(location.search).get("id");if(!id){$("#winAmount").textContent="Ticket ID haipo";return}const token=localStorage.getItem("lb_token");if(!token){$("#winAmount").textContent="Ingia kwenye akaunti kuona ticket yako";return}
try{const r=await fetch("/api/bets/"+encodeURIComponent(id)+"/ticket",{headers:{Authorization:"Bearer "+token}}),d=await r.json();if(!r.ok)throw Error(d.error||"Imeshindikana kufungua ticket");ticket=d.ticket;const won=ticket.isVerifiedWin;
$("#betId").textContent="Bet ID #"+ticket.id;$("#legsCount").textContent=ticket.items.length;$("#legsCountSmall").textContent=ticket.items.length;$("#status").textContent=ticket.status;
$("#congrats").textContent=won?"Congratulations on":"Ticket status";$("#winAmount").textContent=won?"WINNING "+money(ticket.payoutTzs):ticket.status==="LOST"?"BET LOST":"AWAITING RESULT";
$("#odds").textContent=Number(ticket.combined_odds).toFixed(2);$("#stake").textContent=money(ticket.stake_tzs);$("#potential").textContent=money(ticket.potential_return_tzs);$("#payout").textContent=won?money(ticket.payoutTzs):"Not settled";
if(ticket.win_bonus_tzs!=null){$("#bonusRow").hidden=false;$("#bonus").textContent=money(ticket.win_bonus_tzs)}
if(ticket.withholding_tax_tzs!=null){$("#taxRow").hidden=false;$("#tax").textContent=money(ticket.withholding_tax_tzs);if(ticket.withholding_tax_rate!=null)$("#taxRate").textContent=Number(ticket.withholding_tax_rate)+"%:"}
$("#ticketDate").textContent=new Date(ticket.created_at+"Z").toLocaleString();
$("#legs").innerHTML=ticket.items.map((x,i)=>`<article class="leg"><div class="leg-top"><span>${esc(x.kickoff||"")}</span><b class="leg-odds">● ${Number(x.odds).toFixed(2)}</b></div><div class="leg-teams">⚽ ${esc(x.event_name)} ${x.score?`<b class="leg-score">${esc(x.score)}</b>`:""}</div>${x.competition?`<div class="leg-top">${esc(x.competition)}</div>`:""}<div class="leg-pick">${esc(x.market_name)} | ${esc(x.selection_name)}</div></article>`).join("");
$("#shareBtn").disabled=!won;$("#whatsappBtn").disabled=!won;$("#shareHint").textContent=won?"Shiriki ushindi wako WhatsApp au app nyingine.":"Kushare kutafunguliwa baada ya matokeo kuthibitishwa kuwa WON.";
$("#shareBtn").onclick=shareNative;$("#whatsappBtn").onclick=shareWhatsApp;
}catch(e){$("#winAmount").textContent=e.message}}
load();