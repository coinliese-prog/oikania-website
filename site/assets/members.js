const standardCover='assets/oikania-standard-hintergrund.jpg';
let activeFilter="Alle", members=[], vkBilder={}, partner={}, eingeloggt=false;
const filters=["Alle","Energie","Geld","Community","Leben & Wohnen","Wirtschaft","Marketing","Gesundheit","Spiritualität"];
function renderFilters(){
  document.getElementById("filters").innerHTML=filters.map(x=>`<button class="filter ${x===activeFilter?"active":""}" data-filter="${escapeHtml(x)}">${escapeHtml(x)}</button>`).join("");
  document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{activeFilter=b.dataset.filter;renderFilters();renderMembers()})
}
async function loadMembers(){
  showSetupWarning();
  if(!sb){
    document.getElementById("memberGrid").innerHTML='<div class="empty">Supabase ist noch nicht verbunden. Trage URL und Publishable Key in <b>assets/config.js</b> ein.</div>';
    return;
  }
  try{const {data:{session}}=await sb.auth.getSession();eingeloggt=!!session}catch(e){}
  // Neuer, geschützter Weg (SQL 20261228_kontaktdaten-schutz.sql): Verzeichnis ohne Kontaktdaten,
  // Kontaktdaten nur für eingeloggte Mitglieder über mitglieder_kontakte()
  const geschuetzt=await ladeVerzeichnis();
  if(geschuetzt){members=geschuetzt;await nachLaden();return}
  let felder="id,full_name,company,role,location,primary_topic,looking_for,offering,about,avatar_url,cover_url,email,phone,website,social_url,telegram,instagram,facebook,tiktok,termin_url,contact_visible,is_public,offers(id,title,description,url,sort_order,"+(window.OikAngebote?OikAngebote.NEUE_SPALTEN:"image_url,kind,field,price_text,perk,cta_label")+")";
  let {data,error}=await sb.from("profiles").select(felder).eq("is_public",true).order("full_name");
  // Falls Telegram/Instagram/Facebook/TikTok noch fehlen (SQL 20261117_kontakt-netzwerke.sql nicht ausgeführt), ohne sie laden
  if(error&&/termin_url/.test(error.message||"")){felder=felder.replace("termin_url,","");({data,error}=await sb.from("profiles").select(felder).eq("is_public",true).order("full_name"))}
  if(error&&/telegram|instagram|facebook|tiktok/.test(error.message||"")){felder=felder.replace("telegram,instagram,facebook,tiktok,","");({data,error}=await sb.from("profiles").select(felder).eq("is_public",true).order("full_name"))}
  // Falls die Spalte cover_url noch fehlt (SQL 20261019_titelbild.sql nicht ausgeführt), ohne sie laden
  if(error&&/cover_url/.test(error.message||""))({data,error}=await sb.from("profiles").select(felder.replace("cover_url,","")).eq("is_public",true).order("full_name"));
  // Falls die neuen Angebotsfelder noch fehlen (SQL 20261112_angebote.sql nicht ausgeführt), nur die alten laden
  if(error&&/image_url|kind|field|price_text|perk|cta_label/.test(error.message||""))({data,error}=await sb.from("profiles").select(felder.replace(/sort_order,[^)]*\)/,"sort_order)").replace("cover_url,","")).eq("is_public",true).order("full_name"));
  if(error){document.getElementById("memberGrid").innerHTML=`<div class="empty">Daten konnten nicht geladen werden: ${escapeHtml(error.message)}</div>`;return}
  members=data||[];
  await nachLaden();
}
async function ladeVerzeichnis(){
  const r=await sb.from("mitglieder_verzeichnis").select("id,full_name,company,role,location,primary_topic,looking_for,offering,about,avatar_url,cover_url,contact_visible").order("full_name");
  if(r.error)return null; // SQL noch nicht ausgeführt: alter Weg
  const liste=r.data||[],nachId={};liste.forEach(m=>{m.offers=[];nachId[m.id]=m});
  const neu=window.OikAngebote?OikAngebote.NEUE_SPALTEN:"image_url,kind,field,price_text,perk,cta_label";
  let o=await sb.from("offers").select("id,user_id,title,description,url,sort_order,"+neu);
  if(o.error)o=await sb.from("offers").select("id,user_id,title,description,url,sort_order");
  (o.data||[]).forEach(a=>{if(nachId[a.user_id])nachId[a.user_id].offers.push(a)});
  if(eingeloggt){const k=await sb.rpc("mitglieder_kontakte");(k.data||[]).forEach(c=>{if(nachId[c.id])Object.assign(nachId[c.id],c)})}
  return liste;
}
async function nachLaden(){
  // Hintergrundbilder freigeschalteter Partner-Visitenkarten als Ersatz-Titelbild
  try{const vk=await sb.from("visitenkarten").select("id,bild_url").gte("bezahlt_bis",new Date().toISOString().slice(0,10));(vk.data||[]).forEach(v=>{partner[v.id]=true;if(v.bild_url)vkBilder[v.id]=v.bild_url})}catch(e){}
  ortsauswahl();renderMembers();
  // Direktlink mitglieder.html?p=<id> (z. B. von der Seite „Angebote“) öffnet das Profil
  const pid=new URLSearchParams(location.search).get("p");if(pid&&members.some(x=>x.id===pid))openProfile(pid,new URLSearchParams(location.search).has("angebote"));
}
// Weitere Filter: Ort, Angebote, Kontakt, Partner-Visitenkarte, Suche, Sortierung
function kriterium(id){const e=document.getElementById(id);return e?(e.type==="checkbox"?e.checked:e.value):""}
function ortVon(m){return (m.location||"").split(/[,/]/)[0].trim()}
function ortsauswahl(){
 const sel=document.getElementById("fOrt");if(!sel)return;
 const orte=[...new Set(members.filter(m=>(m.looking_for||"").trim()&&(m.offering||"").trim()).map(ortVon).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"de"));
 sel.innerHTML='<option value="">Alle Orte</option>'+orte.map(o=>`<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("");
}
// Anzahl sichtbarer Profile (Heiko 31.12.2026): Standard 10, unten wählbar 20/50/100
function anzahlProSeite(){const n=parseInt(localStorage.getItem("oik_mitglieder_anzahl")||"10",10);return [10,20,50,100].includes(n)?n:10}
function anzahlLeiste(gesamt){
 let el=document.getElementById("mgAnzahl");
 if(!el){el=document.createElement("div");el.id="mgAnzahl";el.className="mg-anzahl";document.getElementById("memberGrid").insertAdjacentElement("afterend",el);
  el.addEventListener("change",e=>{if(e.target.id==="mgAnzahlWahl"){try{localStorage.setItem("oik_mitglieder_anzahl",e.target.value)}catch(_){}renderMembers()}})}
 const n=anzahlProSeite();
 el.hidden=gesamt<=10;
 el.innerHTML=`<span>${Math.min(n,gesamt)} von ${gesamt} Profilen</span><label>Anzeigen: <select id="mgAnzahlWahl" aria-label="Anzahl der angezeigten Profile">${[10,20,50,100].map(x=>`<option value="${x}"${x===n?" selected":""}>${x}</option>`).join("")}</select></label>`;
}
function renderMembers(){
 const q=(document.getElementById("search").value||"").toLowerCase().trim();
 const list=members.filter(m=>{
   // Nur Profile mit ausgefülltem Sucht und Bietet anzeigen
   if(!(m.looking_for||"").trim()||!(m.offering||"").trim())return false;
   const topicOk=activeFilter==="Alle"||m.primary_topic===activeFilter;
   const text=[m.full_name,m.company,m.role,m.location,m.primary_topic,m.looking_for,m.offering,m.about,...(m.offers||[]).flatMap(o=>[o.title,o.description,o.kind,o.field,o.perk])].join(" ").toLowerCase();
   if(!(topicOk && text.includes(q)))return false;
   if(kriterium("fOrt")&&ortVon(m)!==kriterium("fOrt"))return false;
   if(kriterium("fAngebote")&&!(m.offers||[]).length)return false;
   if(kriterium("fKontakt")&&!m.contact_visible)return false;
   if(kriterium("fPartner")&&!vkBilder.hasOwnProperty(m.id)&&!partner[m.id])return false;
   if(kriterium("fSucht")&&!(m.looking_for||"").trim())return false;
   return true;
 });
 const sort=kriterium("fSort")||"az";
 list.sort((a,b)=>sort==="neu"?((b.offers||[]).length-(a.offers||[]).length)||(a.full_name||"").localeCompare(b.full_name||"","de"):(sort==="za"?-1:1)*(a.full_name||"").localeCompare(b.full_name||"","de"));
 document.getElementById("count").textContent=`${list.length} ${list.length===1?"Profil":"Profile"} sichtbar`;
 const gesamt=list.length; list.splice(anzahlProSeite());
 anzahlLeiste(gesamt);
 document.getElementById("memberGrid").innerHTML=list.length?list.map((m,idx)=>{
   const ava=m.avatar_url?`<img src="${escapeHtml(m.avatar_url)}" alt="">`:escapeHtml(initials(m.full_name));
   // Eigenes Titelbild, sonst Bild der Visitenkarte, sonst das OIKANIA-Standardbild
   const eigenes=[m.cover_url,vkBilder[m.id]].find(u=>/^https:\/\/[^'"()\s]+$/.test(u||""));
   const cover = eigenes || standardCover;
   return `<article class="member-card"><div class="member-cover member-photo-cover" style="background-image:url('${cover}');background-position:${eigenes?"center":"center top"}"><div class="avatar">${ava}</div></div><div class="member-body">
   <h3>${escapeHtml(m.full_name||"OIKANIA Mitglied")}</h3><div class="role">${escapeHtml([m.role,m.company].filter(Boolean).join(" · "))}</div><div class="location">⌖ ${escapeHtml(m.location||"")}</div>
   <div class="tags"><span class="tag">${escapeHtml(m.primary_topic||"OIKANIA")}</span></div>
   <div class="member-match"><div class="match"><b>SUCHT</b><span title="${escapeHtml(m.looking_for||"")}">${escapeHtml(m.looking_for||"–")}</span></div><div class="match"><b>BIETET</b><span title="${escapeHtml(m.offering||"")}">${escapeHtml(m.offering||"–")}</span></div></div>
   ${window.OikAngebote?OikAngebote.leiste(m):""}<div class="member-actions"><button class="btn primary small" onclick="openProfile('${m.id}')">Profil ansehen</button>${m.contact_visible?`<button class="btn small" onclick="openProfile('${m.id}')">Kontakt</button>`:""}</div>
   </div></article>`}).join(''):'<div class="empty">Keine passenden Mitglieder gefunden.</div>';
}
function openProfile(id,zuAngeboten){
 const m=members.find(x=>x.id===id); if(!m)return;
 document.getElementById("pAvatar").innerHTML=m.avatar_url?`<img src="${escapeHtml(m.avatar_url)}" alt="">`:escapeHtml(initials(m.full_name));
 pName.textContent=m.full_name||"";pRole.textContent=[m.role,m.company].filter(Boolean).join(" · ");pLocation.textContent=m.location||"";
 pSeek.textContent=m.looking_for||"–";pOffer.textContent=m.offering||"–";pAbout.textContent=m.about||"–";
 if(window.OikAngebote)pOffers.innerHTML=OikAngebote.profilAngebote(m);else pOffers.innerHTML=(m.offers||[]).length?(m.offers||[]).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)).map(o=>`<div class="contact-line"><b style="width:auto">${escapeHtml(o.title)}</b><br>${escapeHtml(o.description||"")}${o.url?`<br><a href="${escapeHtml(o.url)}" target="_blank" rel="noopener">Angebot öffnen →</a>`:""}</div>`).join(""):'<div class="contact-line">Keine Angebote hinterlegt.</div>';
 pContactBox.style.display=m.contact_visible?"block":"none";
 if(m.contact_visible&&!eingeloggt){
  // Kontaktdaten sehen nur eingeloggte Mitglieder
  pContacts.innerHTML='<div class="contact-line">Die Kontaktdaten sehen nur eingeloggte Mitglieder.<br><a class="btn primary small" href="login.html" style="display:inline-block;margin-top:8px">Einloggen</a></div>';
 }else if(m.contact_visible){
  const rows=[];const termin=window.OikNetzwerke&&OikNetzwerke.terminLink?OikNetzwerke.terminLink(m.termin_url):"";
  if(termin)rows.push(`<div class="contact-line"><a class="btn primary" href="${escapeHtml(termin)}" target="_blank" rel="noopener" style="display:inline-block">📅 Termin buchen</a></div>`);
  if(m.email)rows.push(`<div class="contact-line"><b>E-Mail</b><a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a></div>`);
  if(m.phone)rows.push(`<div class="contact-line"><b>Telefon</b><a href="tel:${escapeHtml(m.phone)}">${escapeHtml(m.phone)}</a></div>`);
  if(m.website)rows.push(`<div class="contact-line"><b>Website</b><a href="${escapeHtml(m.website)}" target="_blank" rel="noopener">${escapeHtml(m.website)}</a></div>`);
  if(m.social_url)rows.push(`<div class="contact-line"><b>Social</b><a href="${escapeHtml(m.social_url)}" target="_blank" rel="noopener">Profil öffnen</a></div>`);
  if(window.OikNetzwerke)OikNetzwerke.FELDER.forEach(f=>{const u=OikNetzwerke.link(f,m[f]);if(u)rows.push(`<div class="contact-line"><b>${OikNetzwerke.NAMEN[f]}</b><a href="${escapeHtml(u)}" target="_blank" rel="noopener">${escapeHtml(String(m[f]).trim().replace(/^https?:\/\/(www\.)?/i,""))}</a></div>`)});
  pContacts.innerHTML=rows.join("")||'<div class="contact-line">Keine Kontaktdaten eingetragen.</div>';
 }
 profileModal.classList.add("open");
 if(zuAngeboten)setTimeout(()=>pOffers.scrollIntoView({behavior:"smooth",block:"start"}),60);
}
// Klick auf die Angebotsleiste einer Mitgliedskarte öffnet das Profil bei den Angeboten
document.getElementById("memberGrid").addEventListener("click",e=>{const b=e.target.closest("[data-angebote]");if(b)openProfile(b.dataset.profil,true)});
function closeProfile(){profileModal.classList.remove("open")}
document.getElementById("search").addEventListener("input",renderMembers);
["fOrt","fSort","fAngebote","fKontakt","fPartner","fSucht"].forEach(id=>{const e=document.getElementById(id);if(e)e.addEventListener("change",renderMembers)});
const fReset=document.getElementById("fReset");
if(fReset)fReset.addEventListener("click",()=>{["fAngebote","fKontakt","fPartner","fSucht"].forEach(id=>document.getElementById(id).checked=false);document.getElementById("fOrt").value="";document.getElementById("fSort").value="az";document.getElementById("search").value="";activeFilter="Alle";renderFilters();renderMembers()});
profileModal.addEventListener("click",e=>{if(e.target===profileModal)closeProfile()});
renderFilters();loadMembers();
