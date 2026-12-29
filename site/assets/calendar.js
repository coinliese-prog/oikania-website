let calendarEvents=[];let shownMonth=new Date();shownMonth=new Date(shownMonth.getFullYear(),shownMonth.getMonth(),1);
const monthFmt=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'});const dayFmt=new Intl.DateTimeFormat('de-DE',{weekday:'short',day:'2-digit',month:'2-digit'});const timeFmt=new Intl.DateTimeFormat('de-DE',{hour:'2-digit',minute:'2-digit'});

/* Wiederkehrende Veranstaltungen (Spalten recurrence / recurrence_until, siehe Supabase-SQL/20261117_wiederkehrende-veranstaltungen.sql) */
const RECURRENCE_LABEL={daily:'Täglich',weekly:'Wöchentlich',monthly:'Monatlich'};
function isRecurring(e){return !!RECURRENCE_LABEL[e.recurrence]}
function recurrenceEnd(e){if(!e.recurrence_until)return null;const [y,m,d]=String(e.recurrence_until).slice(0,10).split('-').map(Number);return new Date(y,m-1,d,23,59,59)}
function nthOccurrence(start,rec,n){const x=new Date(start);if(rec==='daily'){x.setDate(x.getDate()+n);return x}if(rec==='weekly'){x.setDate(x.getDate()+7*n);return x}
 /* monatlich: gleicher Kalendertag; Monate ohne diesen Tag (z. B. 31.) werden übersprungen */
 const day=x.getDate();x.setDate(1);x.setMonth(x.getMonth()+n);if(day>new Date(x.getFullYear(),x.getMonth()+1,0).getDate())return null;x.setDate(day);return x}
function occurrences(e,from,to,limit){const start=new Date(e.starts_at);if(!isRecurring(e))return(start>=from&&start<=to)?[start]:[];
 const until=recurrenceEnd(e);const out=[];let n=0;
 if(start<from){const days=Math.floor((from-start)/86400000);n=e.recurrence==='daily'?days-1:e.recurrence==='weekly'?Math.floor(days/7)-1:(from.getFullYear()-start.getFullYear())*12+from.getMonth()-start.getMonth()-1;if(n<0)n=0}
 for(let guard=0;guard<500;guard++,n++){const d=nthOccurrence(start,e.recurrence,n);if(!d)continue;if(d>to||(until&&d>until))break;if(d>=from){out.push(d);if(limit&&out.length>=limit)break}}
 return out}
function nextOccurrence(e,from){return occurrences(e,from,new Date(from.getTime()+400*86400000),1)[0]||null}
function eventEnd(e,d){if(!e.ends_at)return null;return new Date(d.getTime()+(new Date(e.ends_at)-new Date(e.starts_at)))}
function recurrenceText(e){if(!isRecurring(e))return '';const u=recurrenceEnd(e);return RECURRENCE_LABEL[e.recurrence]+(u?' bis '+u.toLocaleDateString('de-DE'):'')}

async function loadCalendar(){showSetupWarning();if(!sb)return;
 const since=new Date(Date.now()-86400000).toISOString();
 const cols='id,title,description,starts_at,ends_at,location,event_url,category,is_online,is_public,recurrence,recurrence_until,user_id';
 let {data,error}=await sb.from('events').select(cols).eq('is_public',true).or(`starts_at.gte."${since}",recurrence.in.(daily,weekly,monthly)`).order('starts_at');
 if(error&&/recurrence/i.test(error.message||'')){/* SQL noch nicht ausgeführt: wie bisher ohne Wiederholungen laden */
  ({data,error}=await sb.from('events').select(cols.replace(',recurrence,recurrence_until','')).eq('is_public',true).gte('starts_at',since).order('starts_at'))}
 if(error){document.getElementById('eventList').innerHTML=`<div class="empty">Veranstaltungen konnten nicht geladen werden: ${escapeHtml(error.message)}</div>`;return}
 await veranstalterLaden(data||[]);
 const now=new Date();
 calendarEvents=(data||[]).filter(e=>!isRecurring(e)||!recurrenceEnd(e)||recurrenceEnd(e)>=now);
 renderCalendar();renderList();}
/* Namen der Veranstalter aus dem öffentlichen Mitgliederverzeichnis (ohne Kontaktdaten); vor dem SQL 20261228 aus profiles */
async function veranstalterLaden(list){const ids=[...new Set(list.map(e=>e.user_id).filter(Boolean))];if(!ids.length)return;
 let r=await sb.from('mitglieder_verzeichnis').select('id,full_name,company,avatar_url').in('id',ids);
 if(r.error)r=await sb.from('profiles').select('id,full_name,company,avatar_url').in('id',ids);
 const nachId={};(r.data||[]).forEach(p=>nachId[p.id]=p);list.forEach(e=>{e.profiles=nachId[e.user_id]||null})}
function sameDay(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate()}
function renderCalendar(){calendarTitle.textContent=monthFmt.format(shownMonth);const y=shownMonth.getFullYear(),m=shownMonth.getMonth();const first=new Date(y,m,1);const days=new Date(y,m+1,0).getDate();const offset=(first.getDay()+6)%7;
 const byDay={};calendarEvents.forEach(e=>occurrences(e,first,new Date(y,m,days,23,59,59)).forEach(d=>{(byDay[d.getDate()]=byDay[d.getDate()]||[]).push({e,d})}));
 let cells=[];for(let i=0;i<offset;i++)cells.push('<div class="calendar-cell muted"></div>');
 for(let d=1;d<=days;d++){const date=new Date(y,m,d);const ev=(byDay[d]||[]).sort((a,b)=>a.d-b.d).map(x=>x.e);cells.push(`<div class="calendar-cell ${sameDay(date,new Date())?'today':''}"><span class="calendar-day">${d}</span><div class="calendar-dots">${ev.slice(0,3).map(e=>`<button class="calendar-event-pill" onclick="scrollToEvent('${e.id}')" title="${escapeHtml(e.title)}${isRecurring(e)?' ('+escapeHtml(recurrenceText(e))+')':''}">${isRecurring(e)?'↻ ':''}${escapeHtml(e.title)}</button>`).join('')}${ev.length>3?`<small>+${ev.length-3} weitere</small>`:''}</div></div>`)}
 calendarGrid.innerHTML=cells.join('');renderUpcoming();}
/* Jede Veranstaltung einmal, mit ihrem nächsten Termin (bei Serien der nächste Wiederholungstermin) */
function nextEntries(from){return calendarEvents.map(e=>({e,d:isRecurring(e)?nextOccurrence(e,from):new Date(e.starts_at)})).filter(x=>x.d).sort((a,b)=>a.d-b.d)}
function renderUpcoming(){const now=new Date();const list=nextEntries(new Date(now.getTime()-3600000)).filter(x=>x.d>=new Date(now.getTime()-3600000)).slice(0,5);upcomingEvents.innerHTML=list.length?list.map(({e,d})=>`<button class="upcoming-card" onclick="scrollToEvent('${e.id}')"><b>${escapeHtml(e.title)}</b><span>${dayFmt.format(d)} · ${timeFmt.format(d)} Uhr${isRecurring(e)?' · ↻ '+escapeHtml(RECURRENCE_LABEL[e.recurrence].toLowerCase()):''}</span><small>${escapeHtml(e.location||(e.is_online?'Online':'Ort folgt'))}</small></button>`).join(''):'<div class="help">Aktuell sind keine kommenden Termine eingetragen.</div>'}
function renderList(){const list=nextEntries(new Date(Date.now()-3600000));eventList.innerHTML=list.length?list.map(({e,d})=>{const end=eventEnd(e,d);const org=e.profiles?.full_name||e.profiles?.company||'OIKANIA';return `<article class="event-card" id="event-${e.id}"><div class="event-datebox"><b>${String(d.getDate()).padStart(2,'0')}</b><span>${d.toLocaleDateString('de-DE',{month:'short'}).replace('.','')}</span></div><div class="event-card-body"><div class="event-meta"><span class="tag">${escapeHtml(e.category||'OIKANIA')}</span>${isRecurring(e)?`<span class="tag">↻ ${escapeHtml(recurrenceText(e))}</span>`:''}<span>${escapeHtml(org)}</span></div><h3>${escapeHtml(e.title)}</h3><p class="event-description-text">${escapeHtml(e.description||'')}</p><div class="event-facts"><span>◷ ${isRecurring(e)?'Nächster Termin: ':''}${dayFmt.format(d)} · ${timeFmt.format(d)}${end?'–'+timeFmt.format(end):''} Uhr</span><span>⌖ ${escapeHtml(e.location||(e.is_online?'Online':'Ort folgt'))}</span></div></div>${/^https?:\/\//i.test(e.event_url||"")?`<div class="event-card-action"><a class="btn primary small" href="${escapeHtml(e.event_url)}" target="_blank" rel="noopener">Mehr erfahren →</a></div>`:''}</article>`}).join(''):'<div class="empty">Noch keine öffentlichen Veranstaltungen eingetragen.</div>'}
function scrollToEvent(id){document.getElementById('event-'+id)?.scrollIntoView({behavior:'smooth',block:'center'})}
prevMonth.onclick=()=>{shownMonth=new Date(shownMonth.getFullYear(),shownMonth.getMonth()-1,1);renderCalendar()};nextMonth.onclick=()=>{shownMonth=new Date(shownMonth.getFullYear(),shownMonth.getMonth()+1,1);renderCalendar()};loadCalendar();
