'use strict'
const $ = selector => document.querySelector(selector)
const app = $('#app')
const labels = ['Stimmung','Ernährung','Verdauung','Schlaf','Bewegung','Stress','Essensmenge','Notiz']
const questions = ['Wie war dein Tag?','Was hast du gegessen?','Wie hat sich dein Bauch heute angefühlt?','Wie hast du geschlafen?','Wie hast du dich bewegt?','Wie viel Stress hattest du?','','Was möchtest du festhalten?']
const defaults = [
  ['Sehr schlecht','Schlecht','Okay','Gut','Sehr gut'],
  ['Milchprodukte','Weizen','Gemüse','Obst','Kaffee','Süßes'],
  ['Beschwerdefrei','Blähungen','Schmerzen','Durchfall','Verstopfung'],
  ['Unruhig','Mittel','Erholsam'],
  ['Spaziergang','Radfahren','Sport','Ruhetag'],
  ['Wenig','Mittel','Viel'],
  ['Zu wenig','Genau richtig','Zu viel']
]
const colors = ['#ff9282','#ffb779','#ffdc79','#ffce55','#8bdfbb']
const palette = ['#95d5ff','#ffd587','#94e1b4','#ffaaa1','#c6b3ff','#ffb8d8']
const dateKey = date => date.toLocaleDateString('sv-SE')
const today = () => dateKey(new Date())
const fmt = day => new Date(day+'T12:00:00').toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
// Keep the original storage key so installed clients retain their entries.
const key = 'tagwerk-v1:' + location.pathname.replace(/index\.html$/, '')
let data = {focus:null,entries:{}}
let blocked = false
try {
  const raw = localStorage.getItem(key)
  if(raw) data = JSON.parse(raw)
} catch { blocked = true }
const editable=[1,2,3,4,5,6]
function optionLists(source) {
  return defaults.map((list,k)=>list.concat(source.extra?.[k]||[]))
}
let options=optionLists(data)
if(data.library?.length===3) data.library.push(...structuredClone(presets.slice(3)))
let drafts = structuredClone(data.entries)
let day = today(), view = data.focus ? 0 : 3, food = 0, symptom = 1
let installPrompt, offlineReady = false
const current = () => drafts[day] ??= {}
const focusAreas=[0,3,2]
function activeFocus() {
  const selected=focusAreas.filter(k=>data.focus?.includes(k))
  return selected.length?selected:focusAreas
}
function persist(next) {
  try {
    if(blocked) throw Error()
    localStorage.setItem(key,JSON.stringify(next))
    data = next
    options=optionLists(data)
    return true
  } catch {
    $('#message').textContent = 'Speichern nicht möglich. Prüfe Speicherplatz und Browserberechtigungen.'
    return false
  }
}
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+['M4 4h16v17H4zM8 2v5m8-5v5M4 10h16','M4 20v-7m8 7V4m8 16V9','M5 12h14m-6-6 6 6-6 6','M5 12h14m-8-6-6 6 6 6','M5 12h14M12 5v14','M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4','M4 12l5 5L20 6','M4 7h16M4 12h16M4 17h16','M3 7h18M3 17h18M7 4v6M16 14v6'][n]+'"/></svg>'
function face(i){return '<svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="77" fill="'+colors[i]+'"/><g stroke="#182e47" stroke-width="6" fill="none" stroke-linecap="round"><path d="'+(i>2?'M42 72q10-19 20 0m36 0q10-19 20 0':'M52 63v10m56-10v10')+'"/><path d="'+['M52 113q28-37 56 0','M61 106q19-18 38 0','M62 102h36','M52 96q28 39 56 0','M50 93h60q-30 55-60 0Z'][i]+'" fill="'+(i===4?'#182e47':'none')+'"/></g><g fill="#f37866" opacity=".55"><ellipse cx="35" cy="89" rx="12" ry="7"/><ellipse cx="125" cy="89" rx="12" ry="7"/></g></svg>'}
function choose(k,j) {
  const a = current()[k] || []
  const exclusive = k===2 ? 0 : k===4 ? 3 : -1
  const single = ![1,2,4].includes(k) || j===exclusive
  current()[k] = a.includes(j) ? a.filter(x=>x!==j) : single ? [j] : [...a.filter(x=>x!==exclusive),j]
  render()
  document.getElementById('v'+k+'-'+j)?.focus({preventScroll:true})
}
function choiceButtons(k) {
  return options[k].map((text,j)=>{
    if(k===2&&j===0) return ''
    const selected=!!current()[k]?.includes(j)
    if(!selected && data.hidden?.[k]?.includes(j)) return ''
    const color=k===0?colors[j]:palette[j%palette.length]
    return '<button id="v'+k+'-'+j+'" style="--pick:'+color+'" aria-pressed="'+selected+'" onclick="choose('+k+','+j+')"'+
      (k===0?' aria-label="'+text+'">'+face(j):'>'+esc(text))+'</button>'
  }).join('')
}
function choices(k){return '<div class="list">'+choiceButtons(k)+'</div>'}
let editing=false
let originView=0, historyLimit=28, historyObserver
let depth=0, pendingTab=null
history.scrollRestoration='manual'

// Keep the URL and diary contents out of the navigation state.
function route(y=0) {
  return {app:'Tagesform',view,day,editing,originView,depth,y,fullMonth}
}
function rememberPage() {
  history.replaceState(route(scrollY),'')
}
function showPage(y=0,message='') {
  render()
  scrollTo(0,y)
  if(message) {
    const status=$('#message')
    status.textContent=message
    if(message==='Tag gespeichert.') {
      status.className='saved-status'
      status.insertAdjacentHTML('afterbegin',icon(6))
      setTimeout(()=>{status.className='';status.textContent=''},2200)
    }
  }
}
function restorePage(state) {
  view=state.view
  day=state.day
  editing=state.editing
  originView=state.originView
  depth=state.depth
  fullMonth=state.fullMonth
  if(view===1&&!visibleScores.size) visibleScores=new Set(activeFocus())
  showPage(state.y)
}
window.addEventListener('popstate',event=>{
  const state=event.state
  if(state?.app!=='Tagesform'||!data.focus) return
  if(pendingTab) {
    const {target,message}=pendingTab
    pendingTab=null
    depth=state.depth
    go(target,message)
  } else restorePage(state)
})
function go(target,message='') {
  // Main tabs are siblings. Collapse any open detail/edit pages first.
  const level=target===0?0:1
  if(depth>level) {
    pendingTab={target,message}
    history.go(level-depth)
    return
  }
  const push=level>depth
  if(push) rememberPage()
  editing=false
  if(target===1) { period=1; anchor=new Date(); visibleScores=new Set(activeFocus()) }
  view=target
  depth=level
  if(push) history.pushState(route(),'')
  else history.replaceState(route(),'')
  showPage(0,message)
}
function openDay(value,edit=false) {
  if(!value || value>today()) return
  const push=view!==2 || (edit&&!editing&&!!data.entries[day])
  if(push) {
    rememberPage()
    depth++
  }
  if(view!==2) originView=view
  editing=edit
  day=value
  view=2
  if(push) history.pushState(route(),'')
  else history.replaceState(route(),'')
  showPage()
}
function dayPicker() {
  const missing=[]
  for(let i=1;i<=7;i++) {
    const d=new Date()
    d.setDate(d.getDate()-i)
    const key=dateKey(d)
    if(!data.entries[key]) missing.push(key)
  }
  return '<dialog id="dates" aria-labelledby="date-title"><div class="row"><h2 id="date-title">Tag nachtragen</h2><button onclick="this.closest(&quot;dialog&quot;).close()">Schließen</button></div>'+
    '<label>Datum auswählen<input id="past-day" type="date" max="'+today()+'" value="'+(missing[0]||today())+'"></label>'+
    '<button class="cta" onclick="openChosenDay()">Tag öffnen</button><p role="status" id="date-error"></p>'+
    '<h2>Fehlende Einträge · letzte 7 Tage</h2>'+
    (missing.length?missing.map(d=>'<button class="date-row" onclick="openDay(&quot;'+d+'&quot;)">'+fmt(d)+icon(4)+'</button>').join(''):'<p>Alle sieben Tage sind eingetragen.</p>')+'</dialog>'
}
function openChosenDay() {
  const input=$('#past-day')
  if(!input.value||!input.validity.valid||input.value>today()) {
    $('#date-error').textContent='Wähle heute oder ein früheres Datum.'
    return
  }
  openDay(input.value)
}
function selectDate(value) {
  if(!value||value>today()) return
  day=value
  render()
}
let fullMonth=false
function fortnight(dayKey) {
  const start=new Date(today()+'T12:00:00')
  start.setDate(start.getDate()-(start.getDay()+6)%7-7)
  const distance=(Date.parse(dayKey)-Date.parse(dateKey(start)))/86400000
  start.setDate(start.getDate()+14*Math.floor(distance/14))
  return Array.from({length:14},(_,i)=>dateKey(new Date(start.getFullYear(),start.getMonth(),start.getDate()+i,12)))
}
function moveMonth(delta) {
  const d=new Date(day+'T12:00:00')
  if(!fullMonth) {
    d.setDate(d.getDate()+14*delta)
    return selectDate(dateKey(d)>today()?today():dateKey(d))
  }
  d.setMonth(d.getMonth()+delta,1)
  const key=dateKey(d)
  if(key<=today()) selectDate(key.slice(0,7)===today().slice(0,7)?today():key)
}
function monthView() {
  const now=today(), selected=new Date(day+'T12:00:00')
  const y=selected.getFullYear(),m=selected.getMonth()
  const count=new Date(y,m+1,0).getDate()
  const offset=fullMonth?(new Date(y,m,1).getDay()+6)%7:0
  const dates=fullMonth?Array.from({length:count},(_,i)=>dateKey(new Date(y,m,i+1,12))):fortnight(day)
  const short=d=>new Date(d+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'short'})
  const title=fullMonth?selected.toLocaleDateString('de-DE',{month:'long',year:'numeric'}):short(dates[0])+' – '+short(dates[13])
  const unit=fullMonth?'Monat':'zwei Wochen'
  const done=dates.filter(d=>data.entries[d]).length
  const focus=activeFocus()
  const grid=dates.map(d=>{
    const saved=!!data.entries[d],future=d>now
    const values=saved?focus.map(k=>data.entries[d][scoreKeys[k]]?.[0]):[]
    const marks=values.map((v,i)=>labels[focus[i]]+' '+(v===undefined?'ohne Bewertung':(v+1)+' von 5'))
    const status=saved?['eingetragen',...marks].join(', '):future?'zukünftig':'offen'
    return '<button class="'+(saved?'done':future?'future':'empty')+'" '+
      (d===now?'aria-current="date" ':'')+(future?'disabled ':'')+
      'aria-pressed="'+(d===day)+'" aria-label="'+fmt(d)+', '+status+'" onclick="selectDate(&quot;'+d+'&quot;)">'+
      Number(d.slice(-2))+(saved?calendarFaces(focus,values):'')+'</button>'
  }).join('')
  const saved=data.entries[day],isToday=day===now
  return '<button class="active-focus" onclick="go(3)">Fokus · '+activeFocus().map(i=>labels[i]).join(' · ')+' '+icon(8)+'</button><div class="row month-head"><button aria-label="Zurück · '+unit+'" onclick="moveMonth(-1)">'+icon(3)+'</button>'+
    '<h1>'+title+'</h1><button aria-label="Vor · '+unit+'" '+(dates.includes(now)?'disabled':'')+' onclick="moveMonth(1)">'+icon(2)+'</button></div>'+
    '<div class="planner">'+['Mo','Di','Mi','Do','Fr','Sa','So'].map(t=>'<small>'+t+'</small>').join('')+
    '<span></span>'.repeat(offset)+grid+'</div>'+
    '<div class="legend"><small>'+icon(6)+' '+done+' eingetragen</small><small><i></i> Offen</small><small><i></i> Heute</small></div>'+
    '<div class="selected-day"><small>'+fmt(day)+'</small><h2>'+(saved?(isToday?'Heute schon eingetragen':'Tag bereits eingetragen'):'Wie war dein Tag?')+'</h2>'+
    (saved?dayFaces(saved):'')+
    (saved?dayPreview(saved):quickForm())+'</div>'+
    '<div class="row date-actions"><button class="action" onclick="fullMonth=!fullMonth;render()">'+(fullMonth?'2 Wochen':'Ganzer Monat')+'</button><button class="action" onclick="document.getElementById(&quot;dates&quot;).showModal()">Anderes Datum</button>'+
    (!isToday?'<button class="action" onclick="selectDate(today())">Zu heute</button>':'')+'</div>'+dayPicker()
}
function quickForm() {
  return '<div class="quick">'+activeFocus().map(k=>'<div class="aspect"><div class="row"><h2>'+labels[k]+'</h2><small>'+ (options[0][current()[scoreKeys[k]]?.[0]]||'')+'</small></div>'+scale(k)+'</div>').join('')+
    '<textarea rows="1" aria-label="Notiz" placeholder="Notiz (optional)" oninput="current().note=this.value;updateAction()">'+esc(current().note||'')+'</textarea></div>'
}
function updateAction() {
  $('.entry-action').outerHTML=entryAction()
}
function entryAction() {
  const saved=!!data.entries[day], form=view===2
  const save=form||(!saved&&(activeFocus().some(k=>current()[scoreKeys[k]]?.length)||current().note?.trim()))
  const label=save?(saved?'Änderungen speichern':'Tag speichern'):saved?'Eintrag bearbeiten':day===today()?'Eintrag hinzufügen':'Eintrag nachtragen'
  const date=new Date(day+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'short'})
  const extra=!form&&!saved&&save
  return '<div class="entry-action">'+(extra?'<button class="action" onclick="openDay(day)">Weitere Angaben</button>':'<time datetime="'+day+'">'+date+'</time>')+
    '<button class="cta'+(save?' save-day':'')+'" aria-label="'+label+' · '+fmt(day)+'" onclick="'+(save?'saveEntry()':'openDay(day,'+saved+')')+'">'+icon(save?6:saved?5:4)+label+'</button></div>'
}
function saveEntry() {
  const entry=structuredClone(current())

  delete entry.customTime
  if(!Object.values(entry).some(v=>typeof v==='string'?v.trim():v.length)) {
    $('#message').textContent='Wähle etwas aus oder schreibe eine Notiz.'; $('#message').scrollIntoView({block:'center'})
    return
  }
  if(persist({...data,entries:{...data.entries,[day]:entry}})) {
    if(day===today()&&systemAlerts()&&location.protocol!=='file:') {
      navigator.serviceWorker.ready.then(reg=>reg.getNotifications({tag:'daily-tagesform'}))
        .then(items=>items.forEach(item=>item.close())).catch(()=>{})
    }
    go(0,'Tag gespeichert.')
  }
}
function dayFaces(e) {
  const faces=focusAreas.filter(k=>e[scoreKeys[k]]?.length).map(k=>{
    const j=e[scoreKeys[k]][0]
    return '<span class="day-score">'+aspectFace(k,j)+'<small>'+labels[k]+'</small><strong>'+options[0][j]+' · '+(j+1)+'/5</strong></span>'
  }).join('')
  return faces?'<span class="day-faces">'+faces+'</span>':''
}
function dayPreview(e) {
  const items=[
    ...(e.tags0||[]),...(e.tags1||[]),...(e.tags2||[]),e.rest,
    [e.bed,e.wake].filter(Boolean).join(' – '),
    ...[2,3,1,6,4,5].flatMap(k=>(e[k]||[]).map(j=>options[k][j])),
    ...(e.tags3||[]),...(e.tags4||[])
  ].filter(Boolean)
  const text=[e.note,e.moodText].filter(Boolean).join(' · ')
  return (items.length?'<span class="day-tags">'+esc([...new Set(items)].join(' · '))+'</span>':'')+
    (text?'<span class="day-note">'+esc(text)+'</span>':'')
}
const filters={query:'',aspect:'',only:false,low:false}
function historyRow(d,newMonth) {
  const entry=data.entries[d]
  const yesterday=new Date()
  yesterday.setDate(yesterday.getDate()-1)
  const when=d===today()?'Heute':d===dateKey(yesterday)?'Gestern':fmt(d).split(',')[0]
  const heading=newMonth?'<h2 class="history-month">'+new Date(d+'T12:00:00').toLocaleDateString('de-DE',{month:'long',year:'numeric'})+'</h2>':''
  const faces=focusAreas.map(k=>{
    const j=entry?.[scoreKeys[k]]?.[0]
    return j===undefined?'':'<span role="img" aria-label="'+labels[k]+' '+(j+1)+' von 5">'+aspectFace(k,j)+'</span>'
  }).join('')
  return heading+'<button class="history-day'+(entry?'':' missing')+'" onclick="openDay(&quot;'+d+'&quot;)"><span class="history-date"><strong>'+when+'</strong><small>'+d.split('-').reverse().join('.')+'</small></span><span class="history-summary">'+
      (entry?(dayPreview(entry)||'Eingetragen'):'Kein Eintrag')+'</span><span class="history-faces">'+faces+'</span>'+icon(2)+'</button>'
}
function matchesHistory(e) {
  const keys=filters.aspect===''?focusAreas:[Number(filters.aspect)]
  if(filters.low&&!keys.some(k=>e[scoreKeys[k]]?.[0]<=1))return false
  if(filters.aspect!==''&&!filters.low){
    const k=keys[0]
    const details=k===0?[e.tags0,e.tags1,e.tags2,e.moodText]:k===3?[e.rest,e.bed,e.wake,e[3]]:[e[2],e.tags3,e.tags4]
    if(!e[scoreKeys[k]]?.length&&!details.some(v=>v?.length))return false
  }
  const text=[e.note,e.moodText,e.rest,...kinds.flatMap((_,i)=>e[tagKey(i)]||[]),
    ...options.flatMap((names,k)=>(e[k]||[]).map(j=>names[j]))].filter(Boolean).join(' ')
  return optionKey(text).includes(optionKey(filters.query))
}
let historyMatches=null
function historyRows(offset,count) {
  const date=new Date()
  date.setHours(12,0,0,0)
  date.setDate(date.getDate()-offset)
  let rows=''
  for(let i=offset;i<offset+count;i++,date.setDate(date.getDate()-1)) {
    const d=historyMatches?historyMatches[i]:dateKey(date)
    if(!d)break
    const newMonth=i===0||(historyMatches?historyMatches[i-1].slice(0,7)!==d.slice(0,7):date.getDate()===new Date(date.getFullYear(),date.getMonth()+1,0).getDate())
    rows+=historyRow(d,newMonth)
  }
  return rows
}
function moreHistory() {
  const older=$('#older')
  older.insertAdjacentHTML('beforebegin',historyRows(historyLimit,28))
  historyLimit+=28
  if(historyMatches&&historyLimit>=historyMatches.length)older.hidden=true
}
function filterHistory(reset=false) {
  if(reset) {
    Object.assign(filters,{query:'',aspect:'',only:false,low:false})
    historyLimit=28
    render()
    return
  }
  filters.query=$('#query').value
  filters.aspect=$('#filter-aspect').value
  filters.only=$('#only').checked
  filters.low=$('#low').checked
  historyLimit=28
  $('#results').innerHTML=historyResults()
  observeHistory()
}
function historyResults(){
  const filtered=filters.query.trim()||filters.aspect!==''||filters.only||filters.low
  historyMatches=filtered?Object.keys(data.entries).filter(d=>d<=today()&&matchesHistory(data.entries[d])).sort().reverse():null
  return (filtered?'<div class="row"><small role="status">'+historyMatches.length+' Treffer</small><button class="action" onclick="filterHistory(true)">Zurücksetzen</button></div>':'')+
    historyRows(0,historyLimit)+'<button id="older" class="action" '+(filtered&&historyMatches.length<=historyLimit?'hidden':'')+' onclick="moreHistory()">Ältere Tage anzeigen</button>'
}
function observeHistory(){
  historyObserver?.disconnect()
  if(!('IntersectionObserver' in window))return
  historyObserver=new IntersectionObserver(([item])=>{
    if(item.isIntersecting&&item.target.isConnected)moreHistory()
  },{rootMargin:'500px'})
  historyObserver.observe($('#older'))
}
function historyView() {
  return '<h1>Verlauf</h1><div class="search-row"><input type="search" id="query" aria-label="Notizen und Aktivitäten suchen" placeholder="Suchen …" oninput="filterHistory()">'+
    '<select id="filter-aspect" aria-label="Aspekt" onchange="filterHistory()"><option value="">Alle Aspekte</option>'+focusAreas.map(k=>'<option value="'+k+'" '+(filters.aspect===String(k)?'selected':'')+'>'+labels[k]+'</option>').join('')+'</select></div>'+
    '<div class="filter-row"><label><input type="checkbox" id="only" '+(filters.only?'checked':'')+' onchange="filterHistory()">Nur mit Eintrag</label><label><input type="checkbox" id="low" '+(filters.low?'checked':'')+' onchange="filterHistory()">Werte 1–2</label></div><div id="results">'+historyResults()+'</div>'
}
function summary(e) {
  return dayFaces(e)+[1,6,2,3,4,5].filter(k=>e[k]?.length).map(k=>'<p>'+labels[k]+' · '+e[k].map(j=>esc(options[k][j])).join(', ')+'</p>').join('')+
    extraSummary(e)+(e.note?'<p>'+esc(e.note)+'</p>':'')
}
function entryView() {
  const saved=data.entries[day]
  if(saved && !editing) {
    const title=day===today()?'Heute schon eingetragen':'Tag bereits eingetragen'
    return '<div class="sky saved"><small>'+fmt(day)+'</small><h1>'+icon(6)+' '+title+'</h1></div>'+
      '<article class="entry">'+summary(saved)+'</article>'+
      '<button class="cta" onclick="openDay(day,true)">'+icon(5)+' Eintrag bearbeiten</button><button class="danger" onclick="removeDay(day)">Eintrag löschen</button>'
  }
  const e=current()
  const focus=activeFocus()
  return '<div class="daily"><h1>'+fmt(day)+'</h1>'+
    focus.map(k=>{
      const j=e[scoreKeys[k]]?.[0]
      return '<div class="aspect"><div class="row"><h2>'+questions[k]+'</h2><small>'+(j===undefined?'':options[0][j])+'</small></div>'+scale(k)+'</div>'
    }).join('')+
    '<textarea aria-label="Notiz" rows="2" placeholder="Notiz (optional)" oninput="current().note=this.value">'+esc(e.note||'')+'</textarea>'+
    '<h2 class="extras-title">Weitere Angaben <small>· optional</small></h2>'+
    (focus.length>1?'<div class="jumps">'+focus.map(k=>'<button class="s'+focusAreas.indexOf(k)+'" onclick="document.getElementById(&quot;extra'+k+'&quot;).scrollIntoView()">'+labels[k]+'</button>').join('')+'</div>':'')+
    focus.map(k=>'<section id="extra'+k+'" class="extras s'+focusAreas.indexOf(k)+'"><h3>'+labels[k]+'</h3>'+
      (k===0?moodExtras():k===3?sleepFields():digestion())+'</section>').join('')+'</div>'
}
function removeDay(d) {
  if(!confirm('Eintrag vom '+fmt(d)+' löschen?')) return
  const entries={...data.entries}
  delete entries[d]
  if(persist({...data,entries})) { delete drafts[d]; go(0) }
}
function foodStats() {
  const start=new Date()
  start.setDate(start.getDate()-13)
  const rows=Object.entries(data.entries).filter(([d,e])=>d>=dateKey(start)&&d<=today()&&e[1]?.length&&e[2]?.length)
  const groups=[true,false].map(flag=>{
    const group=rows.filter(([,e])=>e[1].includes(food)===flag)
    const n=group.filter(([,e])=>e[2].includes(symptom)).length
    return {n,l:group.length,p:group.length?Math.round(n/group.length*100):null}
  })
  const select=(k,name,value)=>'<label>'+labels[k]+'<select onchange="'+name+'=+this.value;document.getElementById(&quot;food-stats&quot;).innerHTML=foodStats()">'+options[k].map((v,i)=>'<option value="'+i+'" '+(i===value?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
  const intro='<p class="sub">Letzte 14 Tage</p>'+select(1,'food',food)+select(2,'symptom',symptom)
  if(!rows.length) return intro+'<p>Noch keine vergleichbaren Tage. Erfasse Lebensmittel und Verdauung am selben Tag.</p>'
  const chart='<div class="chart row">'+groups.map(({n,l,p},i)=>'<div style="width:50%"><svg style="width:100%;height:auto" viewBox="0 0 120 120"><circle cx="60" cy="60" r="49" fill="none" stroke="#e2ecf5" stroke-width="12"/><circle cx="60" cy="60" r="49" pathLength="100" stroke-dasharray="'+(p||0)+' 100" transform="rotate(-90 60 60)" fill="none" stroke="'+(i?'#e4913a':'#165cbb')+'" stroke-width="12"/><text x="60" y="67" text-anchor="middle" fill="#142e4b" font-size="22" font-weight="700">'+(p===null?'–':p+' %')+'</text></svg><b>'+(i?'Ohne':'Mit')+'</b><br>'+n+' von '+l+' Tagen</div>').join('')+'</div>'

  return intro+'<h2>'+esc(options[2][symptom])+' nach Lebensmittelauswahl</h2>'+chart+'<p class="sub">„Mit“ bedeutet, dass du '+esc(options[1][food])+' ausgewählt hast. „Ohne“ zählt Tage mit anderen ausgewählten Lebensmitteln ohne diese Auswahl. Nur Tage mit beiden Angaben zählen. Gemeinsames Auftreten belegt keine Ursache.</p>'
}
function focusControls() {
  return '<div class="focus-controls"><h2>Mein Fokus</h2><div class="focus-picks">'+focusAreas.map(k=>
    '<button class="s'+focusAreas.indexOf(k)+'" data-focus="'+k+'" aria-pressed="'+activeFocus().includes(k)+'" onclick="toggleFocus(this)">'+icon(6)+labels[k]+'</button>'
  ).join('')+'</div><small id="focus-status" role="status">'+(data.focus?'Änderungen werden sofort gespeichert.':'Wähle mindestens einen Bereich.')+'</small></div>'
}
function chosenFocus() {
  return [...document.querySelectorAll('[data-focus][aria-pressed=true]')].map(b=>+b.dataset.focus)
}
function toggleFocus(button) {
  const was=button.getAttribute('aria-pressed')==='true'
  const status=$('#focus-status')
  if(was&&chosenFocus().length===1) {
    status.textContent='Mindestens ein Bereich muss aktiv bleiben.'
    return
  }
  button.setAttribute('aria-pressed',String(!was))
  const focus=chosenFocus()
  if(data.focus&&!persist({...data,focus})) {
    button.setAttribute('aria-pressed',String(was))
    status.textContent='Änderung konnte nicht gespeichert werden.'
    return
  }
  status.textContent=data.focus?'Fokus gespeichert.':'Auswahl für deinen Tagesbogen.'
  syncSetup()
}
function syncSetup() {
  if(!$('#setup'))return
  const focus=chosenFocus()
  $('#routine').hidden=!focus.includes(3)
  $('#symptom-setup').hidden=!focus.includes(2)
}
function readRoutine() {
  return Object.fromEntries(routineKeys.map(k=>[k,document.getElementById(k).value]))
}
function saveRoutine(){
  const ok=!data.focus||persist({...data,routine:readRoutine()})
  $('#routine-status').textContent=ok?(data.focus?'Schlafzeiten gespeichert.':''):'Speichern nicht möglich.'
  return ok
}
function applySettings() {
  const focus=chosenFocus()
  if(focus.length&&persist({...data,focus,routine:readRoutine()})) go(0)
}
function newSymptom() {
  const name=prompt('Welche Beschwerde möchtest du hinzufügen?')?.trim()
  if(!name) return
  if(name.length>50)return alert('Bitte auf 50 Zeichen kürzen.')
  const id=options[2].findIndex(t=>optionKey(t)===optionKey(name))
  if(id>=0) {
    if(data.hidden?.[2]?.includes(id)&&!persist({...data,hidden:{...data.hidden,2:data.hidden[2].filter(i=>i!==id)}}))return
    if(!current()[2]?.includes(id))choose(2,id)
    return
  }
  const next=options[2].length
  if(persist({...data,extra:{...data.extra,2:[...(data.extra?.[2]||[]),name]}}))choose(2,next)
}

const systemDark=matchMedia('(prefers-color-scheme: dark)')
const themes=['dark','light','system']
function applyTheme() {
  const mode=data.theme||'dark'
  const light=mode==='light'||(mode==='system'&&!systemDark.matches)
  document.documentElement.classList.toggle('light',light)
  $('meta[name="theme-color"]').content=light?'#f6f7f9':'#414348'
  document.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.theme===mode))
}
systemDark.addEventListener('change',applyTheme)
function changeTheme(theme) {
  if(persist({...data,theme})) applyTheme()
}
const optionKey=text=>text.trim().replace(/\s+/g,' ').normalize().toLocaleLowerCase('de')
function addHoliday(source) {
  if(source.library&&!source.holidayPreset&&!source.library[2].some(t=>optionKey(t)==='ferien')) source.library[2].push('Ferien')
  source.holidayPreset=true
}
addHoliday(data)
function optionEditor(setup=false,k=2) {
  return '<div data-options="'+k+'" '+(setup?'id="symptom-setup"':'')+'><h2>'+ (k===2?'Übliche Beschwerden':'Schlafqualität')+'</h2><p class="sub">Ausgeblendete Optionen bleiben in früheren Einträgen erhalten.</p>'+
    '<form class="row" onsubmit="event.preventDefault();addOption('+k+')"><input id="new-option'+k+'" aria-label="Neue Option" maxlength="50" required><button class="action">Hinzufügen</button></form>'+
    '<div id="option-status'+k+'" role="status"></div><div id="option-list'+k+'"></div></div>'
}
function showOptions(k,message='') {
  $('#new-option'+k).value=''
  $('#new-option'+k).placeholder=['','z. B. Haferflocken','z. B. Völlegefühl'][k]||'Neue Option'
  $('#option-status'+k).textContent=message
  $('#option-list'+k).innerHTML=options[k].map((name,i)=>{
    if(k===2&&i===0)return ''
    const checked=!data.hidden?.[k]?.includes(i)
    return '<label class="check"><input type="checkbox" '+(checked?'checked ':'')+(k===2&&i===0?'disabled ':'')+
      'onchange="toggleOption('+k+','+i+',this)">'+esc(name)+'</label>'
  }).join('')
}
function addOption(k) {
  const input=$('#new-option'+k)
  const text=input.value.trim().replace(/\s+/g,' ')
  if(!text || options[k].some(v=>optionKey(v)===optionKey(text))) {
    $('#option-status'+k).textContent=text?'Diese Option gibt es schon. Du kannst sie in der Liste aktivieren.':'Bitte gib einen Namen ein.'
    return
  }
  // Neue Werte immer anhängen. Gespeicherte Einträge referenzieren ihre Position.
  const extra={...data.extra,[k]:[...(data.extra?.[k]||[]),text]}
  if(persist({...data,extra})) {
    showOptions(k,text+' hinzugefügt.')
    input.focus()
  }
}
function toggleOption(k,i,box) {
  const ids=new Set(data.hidden?.[k])
  if(box.checked) ids.delete(i)
  else ids.add(i)
  if(ids.size>=options[k].length) {
    box.checked=true
    $('#option-status'+k).textContent='Lass mindestens eine Option aktiv.'
    return
  }
  $('#option-status'+k).textContent=''
  if(!persist({...data,hidden:{...data.hidden,[k]:[...ids]}})) box.checked=!box.checked
}
function settings() {
  const focus=focusControls()
  const restore='<button class="action" onclick="document.getElementById(&quot;backup&quot;).click()">Backup wiederherstellen</button><input hidden id="backup" type="file" accept=".json,application/json" onchange="restoreBackup(this.files[0]);this.value=null">'
  const privacy='<p class="sub">Deine Einträge bleiben in diesem Browserprofil. Beim Löschen der Websitedaten gehen sie verloren.</p>'
  if(!data.focus) return '<div id="setup">'+focus+routineForm()+optionEditor(true)+'<button class="cta" onclick="applySettings()">Tagebuch starten</button>'+privacy+restore+'</div>'
  const paths=['M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z','M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1','M3 4h18v13H3zM8 21h8m-4-4v4']
  const count=Object.keys(data.entries).length
  return '<h1>Einstellungen</h1><div class="prefs"><section>'+focus+'</section><section><h2>Darstellung</h2><div class="themes">'+
    ['Dunkel','Hell','System'].map((name,i)=>'<button data-theme="'+themes[i]+'" onclick="changeTheme(this.dataset.theme)"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="'+paths[i]+'"/></svg>'+name+'</button>').join('')+
    '</div></section><section><h2>Tagebuch</h2>'+
    '<details><summary>Stimmung<small>Gefühle, Aktivitäten und Ereignisse</small></summary><div id="tag-editor">'+manageTags()+'</div></details>'+
    '<details><summary>Schlaf<small>Schlafzeiten und Schlafqualität</small></summary>'+routineForm()+optionEditor(false,3)+'</details>'+
    '<details><summary>Verdauung<small>Beschwerden, Aktivitäten und Ereignisse</small></summary>'+optionEditor()+'<div id="gut-editor">'+manageTags(true)+'</div></details></section>'+reminderSettings()+
    '<section><h2>Daten &amp; Backup</h2><p class="sub">'+count+(count===1?' Eintrag':' Einträge')+' · Nur in diesem Browserprofil</p>'+
    '<small id="last-export">'+exportStatus()+'</small>'+
    '<label class="check">Monatliche Erinnerung<input type="checkbox" role="switch" '+(data.remind===false?'':'checked')+' onchange="setReminder(this)"></label>'+
    '<button class="cta" onclick="document.getElementById(&quot;exports&quot;).showModal()">Backup erstellen</button>'+
    '<dialog id="exports" aria-labelledby="export-title"><div class="row"><h2 id="export-title">Backup erstellen</h2><button onclick="this.closest(&quot;dialog&quot;).close()">Schließen</button></div>'+
    '<button class="cta" onclick="downloadBackup()">JSON · Vollständiges Backup</button><p class="sub">Alle gespeicherten Tage und Einstellungen zur Wiederherstellung.</p>'+
    '<button class="secondary" onclick="exportCsv()">CSV · Für Excel</button><p class="sub">Ein Tag pro Zeile zur Auswertung. Die Backup-Erinnerung bleibt unverändert.</p>'+
    '<small>Beide Dateien sind unverschlüsselt. Bewahre sie sicher auf.</small></dialog>'+
    '<details><summary>Backup wiederherstellen</summary><p class="sub">Wenn du bestätigst, ersetzt das JSON-Backup deine lokalen Einträge und Einstellungen.</p>'+restore+'</details></section>'+
    '<section><div class="row"><h2>Tagesform</h2><strong>Version '+VERSION+'</strong></div><div class="row sub"><span>Offline-Funktion</span><strong id="connection"></strong></div>'+
    '<button class="secondary" onclick="checkUpdate(this)">Nach Updates suchen</button><div role="status" id="update"></div><div id="install"></div></section></div>'
}
function reminderSettings(){
  const time=data.dailyAt||data.preferredTime||'21:00'
  return '<section><h2>Tägliche Erinnerung</h2>'+
    '<label class="check">An offene Tage erinnern<input type="checkbox" role="switch" id="daily-on" '+(data.dailyAt?'checked':'')+' onchange="setDailyReminder(true)"></label>'+
    '<label class="row reminder-time">Uhrzeit<input type="time" id="daily-time" value="'+time+'" onchange="setDailyReminder(false)"></label>'+
    '<small>Nur wenn heute noch kein Eintrag vorliegt. Tagesform muss geöffnet sein. Im Hintergrund kann sich die Erinnerung verzögern.</small>'+
    '<p role="status" id="daily-status"></p><details><summary>Im Kalender erinnern</summary><p class="sub">Importiere den täglichen Termin in deinen Kalender. Er erinnert auch bei geschlossener App und an Tagen mit Eintrag. Ändere oder lösche die Serie direkt im Kalender.</p>'+
    '<button class="secondary" onclick="calendarReminder()">Kalenderdatei laden</button></details></section>'
}
async function setDailyReminder(ask){
  const box=$('#daily-on'), time=$('#daily-time')
  if(!time.value)time.value=data.dailyAt||'21:00'
  const dailyAt=box.checked?time.value:''
  if(!persist({...data,dailyAt,preferredTime:time.value})){box.checked=!!data.dailyAt;return}
  if(ask&&dailyAt&&'Notification' in window&&'serviceWorker' in navigator&&Notification.permission==='default'){
    try{await Notification.requestPermission()}catch{}
  }
  const status=$('#daily-status')
  if(status)status.textContent=!data.dailyAt?'Erinnerung aus.':systemAlerts()?'Erinnerung um '+data.dailyAt+' Uhr aktiviert.':'Hinweis nur innerhalb der App.'
  checkDailyReminder()
}
function systemAlerts(){
  return 'Notification' in window&&Notification.permission==='granted'&&'serviceWorker' in navigator
}
function calendarReminder(){
  const time=$('#daily-time').value||'21:00'
  const start=today().replaceAll('-','')+'T'+time.replace(':','')+'00'
  const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  const url=new URL('./',location.href)
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tagesform//DE','BEGIN:VEVENT','UID:daily-tagesform@'+url.hostname,
    'DTSTAMP:'+stamp,'DTSTART:'+start,'DURATION:PT5M','RRULE:FREQ=DAILY','SUMMARY:Tagesform öffnen','URL:'+url.href,
    'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Tagesform öffnen','END:VALARM','END:VEVENT','END:VCALENDAR','']
  const a=document.createElement('a')
  a.download='Tagesform-Erinnerung.ics'
  a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function reminderDue(now=new Date()){
  return data.focus&&data.dailyAt&&!data.entries[dateKey(now)]&&now.toTimeString().slice(0,5)>=data.dailyAt
}
let alerted=''
async function checkDailyReminder(){
  const banner=$('#daily-reminder')
  const due=reminderDue()
  if(banner)banner.hidden=!due||view===2
  if(!due||!systemAlerts()||alerted===today()||location.protocol==='file:')return
  alerted=today()
  try{
    if(localStorage.getItem(key+':alerted')===alerted)return
    const registration=await navigator.serviceWorker.ready
    if(reminderDue()&&alerted===today()){
      await registration.showNotification('Tagesform',{body:'Wie war dein Tag?',tag:'daily-tagesform',icon:'./icon-192.png'})
      localStorage.setItem(key+':alerted',alerted)
    }
  }catch{if($('#daily-status'))$('#daily-status').textContent='Hinweis nur innerhalb der App.'}
}
setInterval(checkDailyReminder,30000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDailyReminder()})
function backupDue() {
  const first=Object.keys(data.entries).sort()[0]
  if(!first||data.remind===false) return false
  const due=new Date((data.lastBackup||first)+'T12:00:00')
  const n=due.getDate()
  due.setMonth(due.getMonth()+1,1)
  due.setDate(Math.min(n,new Date(due.getFullYear(),due.getMonth()+1,0).getDate()))
  return dateKey(due)<=today()
}
function exportStatus() {
  return 'Letzter JSON-Export: '+(data.lastBackup?data.lastBackup.split('-').reverse().join('.'):'Noch keiner')+(backupDue()?'<br>Monatliches Backup fällig.':'')
}
function setReminder(box) {
  if(!persist({...data,remind:box.checked})) box.checked=!box.checked
  $('#last-export').innerHTML=exportStatus()
}
function download(blob,suffix) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='Tagesform-'+today()+suffix
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  $('#exports').close()
}
function downloadBackup() {
  const snapshot={...data,lastBackup:today()}
  download(new Blob([JSON.stringify({format:'Tagesform-1',data:snapshot},null,2)],{type:'application/json'}),'.json')
  if(persist(snapshot)) $('#last-export').innerHTML=exportStatus()
}
function exportCsv() {
  const rows=[['Datum',...labels.slice(0,7),...kinds,'Stimmungsnotiz','Erholung','Zubettgehen','Aufwachen','Notiz','Stimmung (1–5)','Schlaf (1–5)','Verdauung (1–5)']]
  for(const day of Object.keys(data.entries).sort()) {
    const e=data.entries[day]
    rows.push([day,...options.map((values,i)=>e[i]?.map(j=>values[j]).join(', ')),...kinds.map((_,i)=>e[tagKey(i)]?.join(', ')),e.moodText,e.rest,e.bed,e.wake,e.note,...focusAreas.map(k=>e[scoreKeys[k]]?.length?String(e[scoreKeys[k]][0]+1):'')])
  }
  function cell(value='') {
    const safe=/^\s*[=+@-]/.test(value)?"'"+value:value
    return '"'+safe.replaceAll('"','""')+'"'
  }
  const content=rows.map(row=>row.map(cell).join(';')).join('\r\n')
  download(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'}),'.csv')
}
function readBackup(text) {
  const {format,data:copy}=JSON.parse(text)
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
  const validList=(a,max)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(n=>Number.isInteger(n)&&n>=0&&n<max)
  if(!['Tagesform-1','Tagwerk-1'].includes(format)||!validList(copy.focus,6)||!copy.focus.length||!record(copy.entries)||!themes.includes(copy.theme??'dark')) throw Error()
  const extra={},hidden={}
  for(const k of editable) {
    const names=copy.extra?.[k]??[]
    if(!Array.isArray(names)||names.some(v=>typeof v!=='string'||!v.trim()||v.length>50)) throw Error()
    const all=defaults[k].concat(names)
    if(new Set(all.map(optionKey)).size!==all.length) throw Error()
    const ids=copy.hidden?.[k]??[]
    if(!validList(ids,all.length)||ids.length===all.length||(k===2&&ids.includes(0))) throw Error()
    extra[k]=names
    hidden[k]=ids
  }
  const library=copy.library??structuredClone(presets)
  const routine=copy.routine??{}
  if(!validLibrary(library)||!record(routine)||!Object.entries(routine).every(([k,v])=>(routineKeys.includes(k)||legacyKeys.includes(k))&&validTime(v))) throw Error()
  addHoliday(copy)
  if(library.length===3) library.push(...structuredClone(presets.slice(3)))
  const restoredOptions=optionLists({extra})
  for(const [d,e] of Object.entries(copy.entries)) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||dateKey(new Date(d+'T12:00:00'))!==d||!record(e)) throw Error()
    for(const [k,v] of Object.entries(e)) {
      if(['note','moodText'].includes(k)&&typeof v==='string') continue
      if(['bed','wake'].includes(k)&&validTime(v)) continue
      if(['sleepScore','gutScore'].includes(k)&&validList(v,5)&&v.length<=1) continue
      if(k==='rest'&&(v===''||rested.includes(v))) continue
      if(/^tags[0-4]$/.test(k)&&validTags(v)) continue
      if(!/^[0-6]$/.test(k)||!validList(v,restoredOptions[k].length)) throw Error()
      if(v.length>1&&!(k==='1'||k==='2'&&!v.includes(0)||k==='4'&&!v.includes(3))) throw Error()
    }
  }
  const lastBackup=copy.lastBackup||null
  if(lastBackup&&(!/^\d{4}-\d{2}-\d{2}$/.test(lastBackup)||dateKey(new Date(lastBackup+'T12:00:00'))!==lastBackup)) throw Error()
  const dailyAt=validTime(copy.dailyAt)?copy.dailyAt:''
  return {dailyAt,preferredTime:validTime(copy.preferredTime)?copy.preferredTime:dailyAt,holidayPreset:true,lastBackup,remind:copy.remind!==false,focus:copy.focus,entries:copy.entries,theme:copy.theme??'dark',extra,hidden,library,routine}
}
async function restoreBackup(file) {
  if(!file) return
  let copy
  try { copy=readBackup(await file.text()) }
  catch { $('#message').textContent='Ungültiges Backup. Wähle ein vollständiges JSON-Backup aus Tagesform.';return }
  if(!confirm('Backup mit '+Object.keys(copy.entries).length+' Tagen wiederherstellen? Alle bisherigen Einträge, Entwürfe und Einstellungen werden ersetzt.')) return
  if(!persist(copy)) return
  food=0
  symptom=1
  drafts=structuredClone(copy.entries)
  day=today()
  go(0,'Backup wiederhergestellt.')
}
async function checkUpdate(button) {
  const status=$('#update')
  button.disabled=true
  status.textContent='Suche nach Updates …'
  try {
    const reg=await navigator.serviceWorker?.getRegistration()
    if(!reg) {status.textContent='Update-Suche nicht verfügbar. Öffne die installierte App oder die HTTPS-Seite.';return}
    if(!reg.waiting) await reg.update()
    const worker=reg.installing
    if(worker) await new Promise((resolve,reject)=>{
      function check() {
        if(worker.state==='redundant') reject(Error())
        if(['installed','activating','activated'].includes(worker.state)) resolve()
      }
      worker.addEventListener('statechange',check)
      check()
    })
    if(!reg.waiting) {status.textContent='Tagesform ist aktuell.';return}
    status.textContent='Update verfügbar. Beim Neustart gehen ungespeicherte Änderungen verloren.'
    const restart=document.createElement('button')
    restart.className='action'
    restart.textContent='Update installieren und neu starten'
    restart.onclick=()=>{
      if(!reg.waiting) return location.reload()
      navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
      reg.waiting.postMessage('activate')
    }
    status.append(restart)
  } catch { status.textContent='Update-Suche fehlgeschlagen. Prüfe deine Internetverbindung und versuche es erneut.' }
  finally {button.disabled=false}
}
function installation() {
  if(!$('#install')) return
  $('#connection').textContent=offlineReady?'Bereit':'Noch nicht bereit'
  $('#install').innerHTML=matchMedia('(display-mode: standalone)').matches||navigator.standalone?'':installPrompt?'<button class="action" onclick="installApp()">Tagesform installieren</button>':'<p class="sub">'+(location.protocol==='file:'?'Zum Installieren über HTTPS oder localhost öffnen.':'Falls verfügbar, im Browsermenü „App installieren“ wählen. Auf dem iPhone in Safari über „Teilen“ zum Home-Bildschirm hinzufügen.')+'</p>'
}
async function installApp() {
  if(!installPrompt) return
  const prompt=installPrompt
  installPrompt=null
  await prompt.prompt()
  installation()
}
function render() {

  historyObserver?.disconnect()
  const back=view===2
  const date='<label class="datepick">'+icon(0)+' '+day.split('-').reverse().join('.')+'<input type="date" aria-label="Datum" value="'+day+'" max="'+today()+'" onchange="openDay(this.value)"></label>'
  const nav=['Eintrag','Verlauf','Auswertungen','Einstellungen'].map((name,i)=>{
    const target=[0,4,1,3][i]
    return '<button aria-current="'+((back?originView:view)===target)+'" onclick="'+(target===0?'day=today();':'')+'go('+target+')">'+icon([0,7,1,8][i])+name+'</button>'
  }).join('')
  app.innerHTML='<header>'+(back?'<button onclick="history.back()">'+icon(3)+' Zurück</button>':'<b class="brand">'+face(3)+'Tagesform</b>')+(view===2?date:'')+'</header><main>'+[monthView,stats,entryView,settings,historyView][view]()+'<div role="status" id="message"></div></main>'+(data.focus?'<footer>'+(view===0||(view===2&&(editing||!data.entries[day]))?entryAction():'')+'<nav>'+nav+'</nav></footer>':'')
  if(view===4){ $('#query').value=filters.query; observeHistory() }
  document.querySelectorAll('[data-options]').forEach(el=>showOptions(Number(el.dataset.options)))
  syncSetup()

  if(view===0&&backupDue()) $('main').insertAdjacentHTML('afterbegin','<button class="remind" onclick="go(3);document.getElementById(&quot;last-export&quot;).scrollIntoView()">Monatliches Backup fällig · Zu den Einstellungen</button>')
  if(data.focus&&view!==2) $('main').insertAdjacentHTML('afterbegin','<button id="daily-reminder" class="remind" hidden onclick="openDay(today())">Heute fehlt noch dein Eintrag · Jetzt eintragen</button>')
  checkDailyReminder()
  applyTheme()
  installation()
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;installation()})
window.addEventListener('appinstalled',()=>{installPrompt=null;installation()})
if('serviceWorker' in navigator && location.protocol!=='file:') {
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{offlineReady=true;installation()}).catch(console.error)
}
if(data.focus&&history.state?.app==='Tagesform'&&history.state.depth>0) {
  restorePage(history.state)
} else {
  history.replaceState(route(),'')
  render()
}
