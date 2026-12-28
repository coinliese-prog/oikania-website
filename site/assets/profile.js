
let session=null, profile=null, offers=[], events=[];
(async function init(){
 showSetupWarning();
 if(!sb)return;
 session=await requireSession();if(!session)return;
 document.getElementById("accountEmail").textContent=session.user.email||"";
 await loadProfile();
})();
async function loadProfile(){
 const uid=session.user.id;
 const {data,error}=await sb.from("profiles").select("*").eq("id",uid).maybeSingle();
 if(error){toast(error.message);return}
 profile=data||{id:uid,full_name:session.user.user_metadata?.full_name||"",email:session.user.email,is_public:true,contact_visible:true};
 if(!data){
   const {error:insErr}=await sb.from("profiles").insert(profile);if(insErr){toast(insErr.message);return}
 }
 const {data:o,error:oe}=await sb.from("offers").select("*").eq("user_id",uid).order("sort_order");
 if(oe){toast(oe.message);return} offers=o||[];
 const {data:ev,error:ee}=await sb.from("events").select("*").eq("user_id",uid).order("starts_at");
 if(ee){
   console.error("Events konnten nicht geladen werden:",ee);
   events=[];
   toast("Veranstaltungen konnten noch nicht geladen werden. Bitte prüfen, ob supabase-events.sql ausgeführt wurde.");
 } else {
   events=ev||[];
 }
 fillForm();
}
function fillForm(){
 fullName.value=profile.full_name||"";company.value=profile.company||"";role.value=profile.role||"";locationInput.value=profile.location||"";topic.value=profile.primary_topic||"Wirtschaft";
 lookingFor.value=profile.looking_for||"";offering.value=profile.offering||"";about.value=profile.about||"";
 emailInput.value=profile.email||session.user.email||"";phone.value=profile.phone||"";website.value=profile.website||"";socialUrl.value=profile.social_url||"";
 isPublic.checked=profile.is_public!==false;contactVisible.checked=profile.contact_visible!==false;
 updateAvatar();renderOffers();renderEvents();
}
function updateAvatar(){
 const box=document.getElementById("avatarBox");
 box.innerHTML=profile.avatar_url?`<img src="${escapeHtml(profile.avatar_url)}" alt="">`:escapeHtml(initials(profile.full_name));
 sideName.textContent=profile.full_name||"OIKANIA Mitglied";sideRole.textContent=profile.role||profile.company||"";document.getElementById("sideAvatar").innerHTML=box.innerHTML;
}
function renderOffers(){
 offerEditor.innerHTML=offers.length?offers.map((o,i)=>`<div class="offer-row" data-id="${o.id||""}">
 <label>Titel</label><input class="offer-title" value="${escapeHtml(o.title||"")}">
 <label>Beschreibung</label><textarea class="offer-desc" style="min-height:80px">${escapeHtml(o.description||"")}</textarea>
 <label>Link (optional)</label><input class="offer-url" value="${escapeHtml(o.url||"")}">
 <button class="btn danger small" onclick="removeOffer(${i})">Entfernen</button></div>`).join(""):'<div class="help">Noch keine Angebote angelegt.</div>';
}
function addOffer(){offers.push({id:null,user_id:session.user.id,title:"Neues Angebot",description:"",url:"",sort_order:offers.length});renderOffers()}
async function removeOffer(i){const o=offers[i];if(o.id){const {error}=await sb.from("offers").delete().eq("id",o.id);if(error){toast(error.message);return}}offers.splice(i,1);renderOffers()}
function readOffersFromDOM(){
 offers=[...document.querySelectorAll(".offer-row")].map((row,i)=>({id:row.dataset.id||null,user_id:session.user.id,title:row.querySelector(".offer-title").value.trim(),description:row.querySelector(".offer-desc").value.trim(),url:row.querySelector(".offer-url").value.trim(),sort_order:i})).filter(x=>x.title);
}
function toLocalInput(iso){if(!iso)return "";const d=new Date(iso);const pad=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`}
function isRecurringEvent(e){return ["daily","weekly","monthly"].includes(e.recurrence)}
function renderEvents(){
 const box=document.getElementById("eventEditor"); if(!box)return;
 box.innerHTML=events.length?events.map((e,i)=>`<div class="event-row" data-id="${e.id||""}">
 <div class="event-row-head"><strong>Veranstaltung ${i+1}</strong><button class="btn danger small" type="button" onclick="removeEvent(${i})">Entfernen</button></div>
 <div class="form-grid"><div class="full"><label>Titel</label><input class="event-title" value="${escapeHtml(e.title||"")}" placeholder="z. B. OIKANIA Infoabend"></div>
 <div><label>Beginn</label><input class="event-start" type="datetime-local" value="${toLocalInput(e.starts_at)}"></div><div><label>Ende (optional)</label><input class="event-end" type="datetime-local" value="${toLocalInput(e.ends_at)}"></div>
 <div class="full event-recurring-box" style="padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card,#fff)"><label style="display:flex;align-items:center;gap:8px;margin:0;font-weight:600"><input class="event-recurring" type="checkbox" style="width:auto" ${isRecurringEvent(e)?"checked":""} onchange="this.closest('.event-row').querySelector('.event-recurrence-wrap').style.display=this.checked?'':'none'"> Wiederkehrende Veranstaltung</label>
 <div class="form-grid event-recurrence-wrap" style="margin-top:12px;${isRecurringEvent(e)?"":"display:none"}"><div><label>Wiederholung</label><select class="event-recurrence">${[["daily","Täglich"],["weekly","Wöchentlich"],["monthly","Monatlich"]].map(([v,t])=>`<option value="${v}" ${(e.recurrence||"weekly")===v?"selected":""}>${t}</option>`).join("")}</select></div><div><label>Wiederholen bis (optional)</label><input class="event-recurrence-until" type="date" value="${escapeHtml(String(e.recurrence_until||"").slice(0,10))}"></div></div></div>
 <div><label>Ort</label><input class="event-location" value="${escapeHtml(e.location||"")}" placeholder="Ort oder Online"></div><div><label>Zukunftsfeld</label><select class="event-category">${["Wirtschaft","Community","Marketing","Energie","Geld","Leben & Wohnen","OIKANIA"].map(x=>`<option ${e.category===x?"selected":""}>${x}</option>`).join("")}</select></div>
 <div class="full event-description-wrap"><label>Beschreibung</label><textarea class="event-description" placeholder="Beschreibe die Veranstaltung übersichtlich …\n\nBeispiel:\nWas erwartet die Teilnehmer?\n\n• Punkt 1\n• Punkt 2\n• Punkt 3">${escapeHtml(e.description||"")}</textarea><div class="event-desc-help">Absätze, Leerzeilen und Aufzählungen werden im OIKANIA-Hauptkalender genauso dargestellt. Für Listen kannst Du z. B. mit <b>•</b> oder <b>-</b> beginnen.</div></div>
 <div class="full"><label>Link / Anmeldung / Zoom (optional)</label><input class="event-url" value="${escapeHtml(e.event_url||"")}" placeholder="https://..."></div></div>
 <div class="event-options"><label><input class="event-online" type="checkbox" ${e.is_online?"checked":""}> Online-Veranstaltung</label><label><input class="event-public" type="checkbox" ${e.is_public!==false?"checked":""}> Im OIKANIA-Hauptkalender anzeigen</label></div></div>`).join(""):'<div class="help">Noch keine Veranstaltungen angelegt.</div>';
}
function addEvent(){
 const d=new Date(); d.setMinutes(0,0,0); d.setHours(d.getHours()+1);
 events.push({id:null,user_id:session.user.id,title:"",description:"",starts_at:d.toISOString(),ends_at:"",location:"",event_url:"",category:"OIKANIA",is_online:false,is_public:true,recurrence:"none",recurrence_until:null});
 renderEvents();
 setTimeout(()=>{const rows=document.querySelectorAll(".event-row");const row=rows[rows.length-1];if(row){row.scrollIntoView({behavior:"smooth",block:"center"});const input=row.querySelector(".event-title");if(input)input.focus()}},50);
}
async function removeEvent(i){const e=events[i];if(e.id){const {error}=await sb.from("events").delete().eq("id",e.id);if(error){toast(error.message);return}}events.splice(i,1);renderEvents()}
function readEventsFromDOM(){
 events=[...document.querySelectorAll(".event-row")].map(row=>{const start=row.querySelector(".event-start").value;const end=row.querySelector(".event-end").value;return {id:row.dataset.id||null,user_id:session.user.id,title:row.querySelector(".event-title").value.trim(),description:row.querySelector(".event-description").value.trim(),starts_at:start?new Date(start).toISOString():null,ends_at:end?new Date(end).toISOString():null,location:row.querySelector(".event-location").value.trim(),event_url:row.querySelector(".event-url").value.trim(),category:row.querySelector(".event-category").value,is_online:row.querySelector(".event-online").checked,is_public:row.querySelector(".event-public").checked,recurrence:row.querySelector(".event-recurring").checked?row.querySelector(".event-recurrence").value:"none",recurrence_until:row.querySelector(".event-recurring").checked&&row.querySelector(".event-recurrence-until").value?row.querySelector(".event-recurrence-until").value:null}}).filter(x=>x.title&&x.starts_at);
}
async function saveEventsOnly(){
 if(!sb||!session)return false;
 readEventsFromDOM();
 if(!events.length){toast("Es sind noch keine vollständigen Veranstaltungen angelegt.");return true}
 const existingEvents=events.filter(x=>x.id).map(x=>({...x,id:x.id}));
 const freshEvents=events.filter(x=>!x.id).map(({id,...x})=>x);
 if(existingEvents.length){const {error:e}=await sb.from("events").upsert(existingEvents);if(e){toast("Veranstaltung konnte nicht gespeichert werden: "+e.message);return false}}
 if(freshEvents.length){const {error:e}=await sb.from("events").insert(freshEvents);if(e){toast("Veranstaltung konnte nicht gespeichert werden: "+e.message);return false}}
 toast("Veranstaltungen gespeichert.");
 await loadProfile();
 return true;
}

async function saveProfile(){
 if(!sb||!session)return;
 readOffersFromDOM();
 readEventsFromDOM();
 const p={id:session.user.id,full_name:fullName.value.trim(),company:company.value.trim(),role:role.value.trim(),location:locationInput.value.trim(),primary_topic:topic.value,
 looking_for:lookingFor.value.trim(),offering:offering.value.trim(),about:about.value.trim(),email:emailInput.value.trim(),phone:phone.value.trim(),website:website.value.trim(),social_url:socialUrl.value.trim(),
 is_public:isPublic.checked,contact_visible:contactVisible.checked,updated_at:new Date().toISOString()};
 const {error}=await sb.from("profiles").upsert(p);if(error){toast(error.message);return}
 const existing=offers.filter(x=>x.id).map(x=>({...x,id:x.id}));
 const fresh=offers.filter(x=>!x.id).map(({id,...x})=>x);
 if(existing.length){const {error:e}=await sb.from("offers").upsert(existing);if(e){toast(e.message);return}}
 if(fresh.length){const {error:e}=await sb.from("offers").insert(fresh);if(e){toast(e.message);return}}
 const existingEvents=events.filter(x=>x.id).map(x=>({...x,id:x.id}));
 const freshEvents=events.filter(x=>!x.id).map(({id,...x})=>x);
 if(existingEvents.length){const {error:e}=await sb.from("events").upsert(existingEvents);if(e){toast("Veranstaltung konnte nicht gespeichert werden: "+e.message);return}}
 if(freshEvents.length){const {error:e}=await sb.from("events").insert(freshEvents);if(e){toast("Veranstaltung konnte nicht gespeichert werden: "+e.message);return}}
 toast("Profil und Veranstaltungen gespeichert.");await loadProfile();
}
async function uploadAvatar(){
 const file=avatarFile.files[0];if(!file||!session)return;
 if(file.size>3*1024*1024){toast("Bitte ein Bild unter 3 MB verwenden.");return}
 const ext=(file.name.split(".").pop()||"jpg").toLowerCase();
 const path=`${session.user.id}/avatar.${ext}`;
 const {error}=await sb.storage.from("avatars").upload(path,file,{upsert:true,cacheControl:"3600"});
 if(error){toast(error.message);return}
 const {data}=sb.storage.from("avatars").getPublicUrl(path);
 const url=data.publicUrl+"?v="+Date.now();
 const {error:e}=await sb.from("profiles").update({avatar_url:url,updated_at:new Date().toISOString()}).eq("id",session.user.id);
 if(e){toast(e.message);return}
 profile.avatar_url=url;updateAvatar();toast("Profilbild aktualisiert.");
}


document.addEventListener("DOMContentLoaded",()=>{
 const add1=document.getElementById("addEventBtn");
 const add2=document.getElementById("addAnotherEventBtn");
 const save=document.getElementById("saveEventsBtn");
 if(add1)add1.addEventListener("click",addEvent);
 if(add2)add2.addEventListener("click",addEvent);
 if(save)save.addEventListener("click",saveEventsOnly);
});
