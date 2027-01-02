'use strict'
const $ = selector => document.querySelector(selector)
const app = $('#app')
const labels = ['Stimmung','Ernährung','Verdauung','Schlaf','Bewegung','Stress','Essensmenge','Notiz','Zyklus']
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
const colors = ['#ff9282','#ffb779','#ffdc79','#bfe56e','#8bdfbb']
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
  if(raw) {
    data = JSON.parse(raw)
    // Omit retired settings from subsequent saves and backups.
    delete data.dailyAt
    delete data.preferredTime
  }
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
const cycleFocus=8
const allAreas=[...focusAreas,cycleFocus]
const flowNames=['Keine','Schmierblutung','Leicht','Mittel','Stark','Sehr stark']
const cycleSymptoms=['Krämpfe','Kopfschmerzen','Rückenschmerzen','Brustspannen','Müdigkeit','Blähbauch','Akne','Unterleibsschmerzen','Heisshunger']
const cycleEnabled=()=>data.focus?.includes(cycleFocus)
const selectedAreas=()=>cycleEnabled()?[...activeFocus(),cycleFocus]:activeFocus()
const bleeding=e=>!!(e?.periodStart||e?.periodEnd||e?.flow?.[0]>0)
function cycleItems(e){
  if(!e)return []
  const flow=e.flow?.[0]
  return [e.periodStart?'Periodenbeginn':'',e.periodEnd?'Periodenende':'',flow===undefined?'':'Blutung · '+flowNames[flow],...(e.cycleSymptoms||[])].filter(Boolean)
}
function cycleMark(e){
  if(!cycleEnabled()||!bleeding(e))return ''
  return '<span class="cycle-mark'+(e.periodStart?' start':'')+(e.periodEnd?' end':'')+'" aria-hidden="true"></span>'
}
function cycleDay(d,e){
  if(e?.periodStart)return 1
  const start=Object.keys(data.entries).filter(key=>key<d&&data.entries[key].periodStart).sort().pop()
  return start?1+(Date.parse(d)-Date.parse(start))/86400000:null
}
const cycleLevels=['Sehr stark','Stark','Mittel','Leicht','Keine']
function uterusFace(j){
  const eyes=['M35 39l6 4-6 3m30-7-6 4 6 3','M38 41v4m24-4v4','M38 41v4m24-4v4','M38 41v4m24-4v4','M34 44q4-7 8 0m16 0q4-7 8 0'][j]
  const mouth=['M42 59q8-12 16 0','M44 56q6-5 12 0','M44 54h12','M43 52q7 8 14 0','M41 51h18q-9 17-18 0Z'][j]
  return '<svg viewBox="0 0 100 100" aria-hidden="true" fill="'+colors[j]+'" stroke="#312138" stroke-linejoin="round" stroke-linecap="round" stroke-width="3">'+
    '<path d="M27 34C14 16 4 25 9 41l-6 3C-6 13 15 7 33 26M73 34c13-18 23-9 18 7l6 3c9-31-12-37-30-18"/>'+
    '<ellipse cx="12" cy="50" rx="9" ry="11"/><ellipse cx="88" cy="50" rx="9" ry="11"/>'+
    '<path d="M24 31C28 13 72 13 76 31C81 58 60 64 58 76L57 87H43L42 76C40 64 19 58 24 31Z"/>'+
    '<path d="M34 29q6-5 16-5" stroke="white" opacity=".65" fill="none" stroke-width="4"/>'+
    '<path d="'+eyes+'" fill="none" stroke-width="5"/><path d="'+mouth+'" fill="'+(j===4?'#312138':'none')+'" stroke-width="4"/></svg>'
}
function cycleQuestion(){
  if(!cycleEnabled())return ''
  const value=current().cycleScore?.[0]
  return '<div class="aspect cycle-question"><h2>'+topicIcon(8)+'Menstruationsbeschwerden</h2>'+
    '<div id="rating8" class="choices rating cycle-scale" role="group" aria-label="Menstruationsbeschwerden">'+cycleLevels.map((label,i)=>
      '<button style="--pick:'+colors[i]+'" aria-label="'+(i+1)+' von 5 · Beschwerden: '+label+'" aria-pressed="'+(value===i)+'" onclick="rate(8,'+i+')">'+uterusFace(i)+'<span>'+label+'</span></button>').join('')+'</div>'+
    '</div>'
}
function cycleDetails(){
  if(!cycleEnabled())return ''
  const e=current(),index=cycleDay(day,e)
  return '<section class="cycle-fields extras s3" id="extra8"><div class="row"><h3>'+topicIcon(8)+'Zyklus</h3><small>'+(index?'Zyklustag '+index:'')+'</small></div>'+
    '<div class="period-edges" role="group" aria-label="Blutung">'+
    '<button class="period-start" aria-pressed="'+!!e.periodStart+'" onclick="changeCycle(this,0)">'+icon(6)+'Erster Tag der Blutung</button>'+
    '<button class="period-start period-end" aria-pressed="'+!!e.periodEnd+'" onclick="changeCycle(this,3)">'+icon(6)+'Letzter Tag der Blutung</button></div>'+
    '<h3>Blutungsstärke</h3><div class="tags">'+flowNames.map((name,i)=>
      '<button aria-pressed="'+(e.flow?.[0]===i)+'" onclick="changeCycle(this,1,'+i+')">'+name+'</button>').join('')+'</div>'+
    '<h3>Beschwerden</h3><div class="tags">'+cycleSymptoms.map((label,i)=>
      '<button aria-pressed="'+!!e.cycleSymptoms?.includes(label)+'" onclick="changeCycle(this,2,'+i+')">'+label+'</button>').join('')+'</div></section>'
}
function changeCycle(button,field,i){
  const e=current()
  if(field===0){
    e.periodStart=e.periodStart?'':'start'
    if(e.periodStart&&e.flow?.[0]===0)e.flow=[]
  }else if(field===3){
    e.periodEnd=e.periodEnd?'':'end'
    if(e.periodEnd&&e.flow?.[0]===0)e.flow=[]
  }else if(field===1){
    e.flow=e.flow?.[0]===i?[]:[i]
    if(e.flow[0]===0){e.periodStart='';e.periodEnd=''}
  }else{
    const name=cycleSymptoms[i],items=e.cycleSymptoms||[]
    e.cycleSymptoms=items.includes(name)?items.filter(t=>t!==name):[...items,name]
  }
  const selector='.cycle-fields button'
  const position=[...document.querySelectorAll(selector)].indexOf(button)
  if($('.cycle-fields'))$('.cycle-fields').outerHTML=cycleDetails()
  const selected=document.querySelectorAll(selector)[position]
  selected.focus({preventScroll:true})
}
function topicIcon(k) {
  const paths={
    0:'<circle cx="12" cy="12" r="9.5"/><path d="M8 14q4 5 8 0M9 9v1m6-1v1"/>',
    3:'<path d="M20.7 14.3A9.3 9.3 0 0 1 9.7 3.1a9.5 9.5 0 1 0 11 11.2Z"/><path d="m17 2 1.1 3.1L21 6.3l-2.9 1.1L17 10.5l-1.1-3.1L13 6.3l2.9-1.2Z"/>',
    2:'<path d="M8 2v4c0 3 3 3 4 1 3-5 10-2 10 4 0 6-5 10-10 8-4-2-6-1-6 3H2c0-6 2-8 6-8 2 0 2-2 0-3-3-1-4-3-4-6V2M16 8q3 0 3 4"/>',
    8:'<path d="M6 8C2 2 0 7 2 11m16-3c4-6 6-1 4 3M6 8C6 3 18 3 18 8c0 6-4 6-4 12h-4C10 14 6 14 6 8Z"/><circle cx="3" cy="13" r="1.8"/><circle cx="21" cy="13" r="1.8"/>'
  }
  return '<svg class="topic-icon s'+allAreas.indexOf(k)+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>'
}
function periodLengths() {
  const lengths=new Map()
  let start
  for(const d of Object.keys(data.entries).sort()) {
    const e=data.entries[d]
    if(e.periodStart)start=d
    if(e.periodEnd&&start) {
      lengths.set(d,1+(Date.parse(d)-Date.parse(start))/86400000)
      start=null
    }
  }
  return lengths
}
function cycleComparison(days) {
  const keys=focusAreas.filter(k=>visibleScores.has(k))
  if(!keys.length||period===0)return ''
  const entries=days.map(d=>data.entries[d]).filter(Boolean)
  const groups=[entries.filter(bleeding),entries.filter(e=>e.flow?.[0]===0)]
  const compare=keys.map(k=>{
    const samples=groups.map(group=>group.map(e=>e[scoreKeys[k]]?.[0]).filter(Number.isInteger))
    const enough=samples.every(a=>a.length>=5)
    const bars=samples.map((a,i)=>{
      if(!enough)return '<small>'+(i?'Ohne':'Mit')+' · '+a.length+(a.length===1?' Tag':' Tage')+'</small> '
      const mean=1+a.reduce((sum,v)=>sum+v,0)/a.length
      return '<div class="cycle-bar"><span>'+(i?'Ohne':'Mit')+'</span>'+
        '<span class="cycle-track"><i style="width:'+(mean*20)+'%"></i></span>'+
        '<strong>'+mean.toFixed(1).replace('.',',')+'</strong><small>'+a.length+(a.length===1?' Tag':' Tage')+'</small></div>'
    }).join('')
    return '<div class="cycle-pair'+(enough?'':' pending')+'"><h3>'+topicIcon(k)+labels[k]+'</h3>'+bars+
      (enough?'':'<small> · Noch zu wenige Werte</small>')+'</div>'
  }).join('')
  return '<section class="cycle-compare"><h2>Mit und ohne Blutung</h2>'+
    '<p class="sub">Durchschnitt von 1 bis 5 im gewählten Zeitraum. Mindestens 5 bewertete Tage je Gruppe.</p>'+compare+
    '<p class="sub">„Mit“ umfasst auch Schmierblutungen und markierte Anfangs- oder Endtage. „Ohne“ zählt nur Tage mit der Angabe „Keine“. Unterschiede zeigen keine Ursache.</p></section>'
}
function cycleStats(days){
  const dates=days.filter(d=>cycleItems(data.entries[d]).length||data.entries[d]?.cycleScore?.length)
  const starts=Object.keys(data.entries).filter(d=>data.entries[d].periodStart).sort()
  const lengths=periodLengths()
  const selected=dates.filter(d=>data.entries[d].periodStart||data.entries[d].periodEnd)
  const count=dates.filter(d=>bleeding(data.entries[d])).length
  const symptoms=cycleSymptoms.map(t=>[t,dates.filter(d=>data.entries[d].cycleSymptoms?.includes(t)).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1])
  return '<section class="cycle-stats"><h2>'+topicIcon(8)+'Zyklus</h2>'+
    (!dates.length?'<p class="sub">Keine Zyklusangaben im Zeitraum.</p>':
    '<p>'+count+(count===1?' Tag':' Tage')+' mit Blutung inkl. Schmierblutung · '+dates.length+(dates.length===1?' Tag erfasst':' Tage erfasst')+'</p>'+
    selected.map(d=>{
      const e=data.entries[d],length=lengths.get(d)
      const previous=e.periodStart&&starts[starts.indexOf(d)-1]
      const gap=previous?(Date.parse(d)-Date.parse(previous))/86400000:null
      return '<button class="date-row" onclick="openDay(&quot;'+d+'&quot;)"><span>'+(e.periodStart?(e.periodEnd?'Beginn und Ende':'Beginn'):'Ende')+' · '+d.split('-').reverse().join('.')+
        (length?'<br><small>Dauer · '+length+(length===1?' Tag':' Tage')+'</small>':'')+(gap?'<br><small>Abstand zum vorigen Beginn · '+gap+' Tage</small>':'')+'</span>'+icon(2)+'</button>'
    }).join('')+symptoms.map(([t,n])=>'<div class="row tagrow"><span>'+t+'</span><strong>'+n+(n===1?' Tag':' Tage')+'</strong></div>').join(''))+'</section>'
}
function activeFocus() {
  const selected=focusAreas.filter(k=>data.focus?.includes(k))
  return selected.length||cycleEnabled()?selected:focusAreas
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
function face(i,color=colors[i]){return '<svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="77" fill="'+color+'"/><g stroke="#182e47" stroke-width="6" fill="none" stroke-linecap="round"><path d="'+(i>2?'M42 72q10-19 20 0m36 0q10-19 20 0':'M52 63v10m56-10v10')+'"/><path d="'+['M52 113q28-37 56 0','M61 106q19-18 38 0','M62 102h36','M52 96q28 39 56 0','M50 93h60q-30 55-60 0Z'][i]+'" fill="'+(i===4?'#182e47':'none')+'"/></g><g fill="#f37866" opacity=".55"><ellipse cx="35" cy="89" rx="12" ry="7"/><ellipse cx="125" cy="89" rx="12" ry="7"/></g></svg>'}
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
  return {app:'Tagesform',view,day,editing,originView,depth,y}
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
  if(view===1&&!visibleScores.size) visibleScores=new Set(selectedAreas())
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
  if(target===1) { period=1; anchor=new Date(); visibleScores=new Set(selectedAreas()) }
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
function selectDate(value) {
  if(!value||value>today()) return
  day=value
  render()
}
function fortnight(dayKey) {
  const start=new Date(today()+'T12:00:00')
  start.setDate(start.getDate()-(start.getDay()+6)%7-7)
  const distance=(Date.parse(dayKey)-Date.parse(dateKey(start)))/86400000
  start.setDate(start.getDate()+14*Math.floor(distance/14))
  return Array.from({length:14},(_,i)=>dateKey(new Date(start.getFullYear(),start.getMonth(),start.getDate()+i,12)))
}
function moveFortnight(delta) {
  const d=new Date(day+'T12:00:00')
  d.setDate(d.getDate()+14*delta)
  selectDate(dateKey(d)>today()?today():dateKey(d))
}
function fortnightView() {
  const now=today(),dates=fortnight(day)
  const short=d=>new Date(d+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'short'})
  const title=short(dates[0])+' – '+short(dates[13])
  const done=dates.filter(d=>data.entries[d]).length
  const focus=selectedAreas()
  const grid=dates.map(d=>{
    const saved=!!data.entries[d],future=d>now
    const values=saved?focus.map(k=>data.entries[d][scoreKeys[k]]?.[0]):[]
    const marks=values.map((v,i)=>labels[focus[i]]+' '+(v===undefined?'ohne Bewertung':(v+1)+' von 5'))
    if(cycleEnabled())marks.push(...cycleItems(data.entries[d]))
    const status=saved?['eingetragen',...marks].join(', '):future?'zukünftig':'offen'
    return '<button class="'+(saved?'done':future?'future':'empty')+'" '+
      (d===now?'aria-current="date" ':'')+(future?'disabled ':'')+
      'aria-pressed="'+(d===day)+'" aria-label="'+fmt(d)+', '+status+'" onclick="selectDate(&quot;'+d+'&quot;)">'+
      Number(d.slice(-2))+(saved&&focus.length?calendarFaces(focus,values):'')+cycleMark(data.entries[d])+'</button>'
  }).join('')
  const saved=data.entries[day],isToday=day===now
  return '<button class="active-focus" onclick="go(3)">Fokus · '+selectedAreas().map(i=>labels[i]).join(' · ')+' '+icon(8)+'</button><div class="row month-head"><button aria-label="Zurück · zwei Wochen" onclick="moveFortnight(-1)">'+icon(3)+'</button>'+
    '<h1>'+title+'</h1><button aria-label="Vor · zwei Wochen" '+(dates.includes(now)?'disabled':'')+' onclick="moveFortnight(1)">'+icon(2)+'</button></div>'+
    '<div class="planner">'+['Mo','Di','Mi','Do','Fr','Sa','So'].map(t=>'<small>'+t+'</small>').join('')+
    grid+'</div>'+
    '<div class="legend"><small>'+icon(6)+' '+done+' eingetragen</small><small><i></i> Offen</small><small><i></i> Heute</small></div>'+
    '<div class="selected-day"><small>'+fmt(day)+'</small><h2>'+(saved?(isToday?'Heute schon eingetragen':'Tag bereits eingetragen'):'Wie war dein Tag?')+'</h2>'+
    (saved&&cycleEnabled()&&cycleDay(day,saved)?'<small>Zyklustag '+cycleDay(day,saved)+'</small>':'')+
    (saved?summary(saved):quickForm())+'</div>'+
    (!isToday?'<button class="action today-link" onclick="selectDate(today())">Zu heute</button>':'')
}
let expandedNote=''
function noteField(){
  const note=current().note||''
  const open=note||expandedNote===day
  return '<details class="note-field" '+(open?'open':'')+' ontoggle="toggleNote(this)">'+
    '<summary>'+icon(5)+'<span>'+(note?'Notiz':'Notiz hinzufügen')+'</span></summary>'+
    '<textarea rows="2" aria-label="Notiz" placeholder="Was möchtest du festhalten?" oninput="current().note=this.value;if(view===0)updateAction()">'+esc(note)+'</textarea></details>'
}
function toggleNote(el){
  if(!el.isConnected)return
  if(el.open&&expandedNote!==day&&!current().note)el.querySelector('textarea').focus()
  expandedNote=el.open?day:''
}
function quickForm() {
  return '<div class="quick">'+activeFocus().map(k=>'<div class="aspect"><div class="row"><h2>'+topicIcon(k)+labels[k]+'</h2><small>'+ (options[0][current()[scoreKeys[k]]?.[0]]||'')+'</small></div>'+scale(k)+'</div>').join('')+
    cycleQuestion()+noteField()+'</div>'
}
function updateAction() {
  $('.entry-action').outerHTML=entryAction()
}
function entryAction() {
  const saved=!!data.entries[day], form=view===2
  const save=form||(!saved&&(selectedAreas().some(k=>current()[scoreKeys[k]]?.length)||(cycleEnabled()&&cycleItems(current()).length)||current().note?.trim()))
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
    go(0,'Tag gespeichert.')
  }
}
function dayPreview(e) {
  const {details,other}=entryDetails(e)
  const line=(title,text,symbol='',tone='')=>'<span class="history-line '+tone+'">'+symbol+'<strong>'+title+'</strong><span>'+esc(text)+'</span></span>'
  const groups=allAreas.map(k=>{
    const j=e[scoreKeys[k]]?.[0]
    const items=k===3&&e.bed&&e.wake?[...details[k].slice(0,2),['Zeiten',e.bed+'–'+e.wake]]:details[k]
    const parts=items.filter(([,v])=>v).map(([name,v])=>['Blutung','Zubettgehen','Aufwachen'].includes(name)?name+' '+v:v)
    if(j===undefined&&!parts.length)return ''
    const rating=j===undefined?'':(k===cycleFocus?cycleLevels[j]:options[0][j])
    const symbol=j===undefined?topicIcon(k):'<span role="img" aria-label="'+labels[k]+' '+(j+1)+' von 5">'+aspectFace(k,j)+'</span>'
    return line(labels[k],parts.join(' · ')||rating,symbol,'s'+allAreas.indexOf(k))
  }).join('')
  return groups+other.map(([name,v])=>v?line(name,v):'').join('')+(e.note?line('Notiz',e.note):'')
}
const filters={query:'',aspect:'',only:false,low:false}
function historyRow(d,newMonth) {
  const entry=data.entries[d]
  const yesterday=new Date()
  yesterday.setDate(yesterday.getDate()-1)
  const when=d===today()?'Heute':d===dateKey(yesterday)?'Gestern':fmt(d).split(',')[0]
  const heading=newMonth?'<h2 class="history-month">'+new Date(d+'T12:00:00').toLocaleDateString('de-DE',{month:'long',year:'numeric'})+'</h2>':''
  return heading+'<button class="history-day'+(entry?'':' missing')+'" onclick="openDay(&quot;'+d+'&quot;)"><span class="history-date"><strong>'+when+'</strong><small>'+d.split('-').reverse().join('.')+'</small></span><span class="history-summary">'+
      (entry?(dayPreview(entry)||'Eingetragen'):'Kein Eintrag')+'</span>'+icon(2)+'</button>'
}
function matchesHistory(e) {
  const keys=filters.aspect===''?allAreas:[Number(filters.aspect)]
  if(filters.low&&!keys.some(k=>e[scoreKeys[k]]?.[0]<=1))return false
  if(filters.aspect===String(cycleFocus)&&!e.cycleScore?.length&&!cycleItems(e).length)return false
  if(filters.aspect!==''&&filters.aspect!==String(cycleFocus)&&!filters.low){
    const k=keys[0]
    const details=k===0?[e.tags0,e.tags1,e.tags2,e.moodText]:k===3?[e.rest,e.bed,e.wake,e[3]]:[e[2],e.tags3,e.tags4]
    if(!e[scoreKeys[k]]?.length&&!details.some(v=>v?.length))return false
  }
  const text=[...cycleItems(e),e.note,e.moodText,e.rest,...kinds.flatMap((_,i)=>e[tagKey(i)]||[]),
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
    '<select id="filter-aspect" aria-label="Aspekt" onchange="filterHistory()"><option value="">Alle Aspekte</option>'+allAreas.map(k=>'<option value="'+k+'" '+(filters.aspect===String(k)?'selected':'')+'>'+labels[k]+'</option>').join('')+'</select></div>'+
    '<div class="filter-row"><label><input type="checkbox" id="only" '+(filters.only?'checked':'')+' onchange="filterHistory()">Nur mit Eintrag</label><label><input type="checkbox" id="low" '+(filters.low?'checked':'')+' onchange="filterHistory()">Werte 1–2</label></div><div id="results">'+historyResults()+'</div>'
}
function entryDetails(e) {
  const values=k=>e[k]?.map(j=>options[k][j]).join(', ')
  const tags=i=>e[tagKey(i)]?.join(', ')
  const details={
    0:[['Gefühle',tags(0)],['Aktivitäten',tags(1)],['Ereignisse',tags(2)],['Notiz',e.moodText]],
    3:[['Schlafqualität',values(3)],['Morgens',e.rest],['Zubettgehen',e.bed],['Aufwachen',e.wake]],
    2:[['Beschwerden',values(2)],['Aktivitäten',tags(3)],['Ereignisse',tags(4)]],
    8:[['Periode',[e.periodStart?'Erster Tag':'',e.periodEnd?'Letzter Tag':''].filter(Boolean).join(' und ')],
       ['Blutung',flowNames[e.flow?.[0]]],['Beschwerden',e.cycleSymptoms?.join(', ')]]
  }
  return {details,other:[1,6,4,5].map(k=>[labels[k],values(k)])}
}
function summary(e) {
  const {details,other}=entryDetails(e)
  const rows=items=>items.filter(([,v])=>v).map(([name,v])=>
    '<div class="detail-line"><dt>'+name+'</dt><dd>'+esc(v)+'</dd></div>').join('')
  const groups=allAreas.map(k=>{
    const j=e[scoreKeys[k]]?.[0]
    const description=rows(details[k])
    if(j===undefined&&!description)return ''
    const symbol=j===undefined?topicIcon(k):aspectFace(k,j)
    const rating=j===undefined?'':'<span class="detail-score">'+(k===cycleFocus?cycleLevels[j]:options[0][j])+' · '+(j+1)+'/5</span>'
    return '<div class="day-group s'+allAreas.indexOf(k)+'"><div class="detail-heading">'+symbol+'<h3>'+
      (k===cycleFocus?'Menstruationsbeschwerden':labels[k])+'</h3>'+rating+'</div>'+
      (description?'<dl>'+description+'</dl>':'')+(k===3?nightPreview(e):'')+'</div>'
  }).join('')
  const legacy=rows(other)
  return '<div class="day-details">'+groups+
    (legacy?'<div class="day-group"><h3>Weitere Angaben</h3><dl>'+legacy+'</dl></div>':'')+
    (e.note?'<div class="day-group"><h3>Tagesnotiz</h3><p>'+esc(e.note)+'</p></div>':'')+'</div>'
}
function entryView() {
  const saved=data.entries[day]
  const deleteButton=saved?'<button class="danger delete-day" onclick="removeDay(day)">Eintrag löschen</button>':''
  if(saved && !editing) {
    const title=day===today()?'Heute schon eingetragen':'Tag bereits eingetragen'
    return '<div class="sky saved"><small>'+fmt(day)+'</small><h1>'+icon(6)+' '+title+'</h1></div>'+
      '<article class="entry">'+summary(saved)+'</article>'+
      '<button class="cta" onclick="openDay(day,true)">'+icon(5)+' Eintrag bearbeiten</button>' + deleteButton
  }
  const e=current()
  const focus=activeFocus()
  return '<div class="daily"><h1>'+fmt(day)+'</h1>'+
    focus.map(k=>{
      const j=e[scoreKeys[k]]?.[0]
      return '<div class="aspect"><div class="row"><h2>'+topicIcon(k)+questions[k]+'</h2><small>'+(j===undefined?'':options[0][j])+'</small></div>'+scale(k)+'</div>'
    }).join('')+
    cycleQuestion()+noteField()+
    '<h2 class="extras-title">Weitere Angaben <small>· optional</small></h2>'+
    (selectedAreas().length>1?'<div class="jumps">'+selectedAreas().map(k=>'<button class="s'+allAreas.indexOf(k)+'" onclick="document.getElementById(&quot;extra'+k+'&quot;).scrollIntoView()">'+labels[k]+'</button>').join('')+'</div>':'')+
    focus.map(k=>'<section id="extra'+k+'" class="extras s'+focusAreas.indexOf(k)+'"><h3>'+topicIcon(k)+labels[k]+'</h3>'+
      (k===0?moodExtras():k===3?sleepFields():digestion())+'</section>').join('')+cycleDetails()+deleteButton+'</div>'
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
  return '<div class="focus-controls"><h2>Mein Fokus</h2><div class="focus-picks">'+allAreas.map(k=>
    '<button class="s'+allAreas.indexOf(k)+'" data-focus="'+k+'" aria-pressed="'+(activeFocus().includes(k)||k===cycleFocus&&!!cycleEnabled())+'" onclick="toggleFocus(this)">'+topicIcon(k)+labels[k]+icon(6)+'</button>'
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
    '<details><summary>Verdauung<small>Beschwerden, Aktivitäten und Ereignisse</small></summary>'+optionEditor()+'<div id="gut-editor">'+manageTags(true)+'</div></details></section>'+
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
  const rows=[['Datum',...labels.slice(0,7),...kinds,'Stimmungsnotiz','Erholung','Zubettgehen','Aufwachen','Notiz','Stimmung (1–5)','Schlaf (1–5)','Verdauung (1–5)','Periodenbeginn','Periodenende','Blutungsstärke','Zyklusbeschwerden','Periodenbefinden (1–5)']]
  for(const day of Object.keys(data.entries).sort()) {
    const e=data.entries[day]
    rows.push([day,...options.map((values,i)=>e[i]?.map(j=>values[j]).join(', ')),...kinds.map((_,i)=>e[tagKey(i)]?.join(', ')),e.moodText,e.rest,e.bed,e.wake,e.note,...focusAreas.map(k=>e[scoreKeys[k]]?.length?String(e[scoreKeys[k]][0]+1):''),e.periodStart?'Ja':'',e.periodEnd?'Ja':'',flowNames[e.flow?.[0]],e.cycleSymptoms?.join(', '),e.cycleScore?.length?String(e.cycleScore[0]+1):''])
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
  if(!['Tagesform-1','Tagwerk-1'].includes(format)||!validList(copy.focus,9)||copy.focus.some(k=>k===6||k===7)||!copy.focus.length||!record(copy.entries)||!themes.includes(copy.theme??'dark')) throw Error()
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
      if(k==='periodEnd'&&(v===''||v==='end'&&e.flow?.[0]!==0))continue
      if(k==='periodStart'&&(v===''||v==='start'&&e.flow?.[0]!==0))continue
      if(k==='flow'&&validList(v,flowNames.length)&&v.length<=1)continue
      if(k==='cycleSymptoms'&&validTags(v)&&v.every(t=>cycleSymptoms.includes(t)))continue
      if(['note','moodText'].includes(k)&&typeof v==='string') continue
      if(['bed','wake'].includes(k)&&validTime(v)) continue
      if(['sleepScore','gutScore','cycleScore'].includes(k)&&validList(v,5)&&v.length<=1) continue
      if(k==='rest'&&(v===''||rested.includes(v))) continue
      if(/^tags[0-4]$/.test(k)&&validTags(v)) continue
      if(!/^[0-6]$/.test(k)||!validList(v,restoredOptions[k].length)) throw Error()
      if(v.length>1&&!(k==='1'||k==='2'&&!v.includes(0)||k==='4'&&!v.includes(3))) throw Error()
    }
  }
  const lastBackup=copy.lastBackup||null
  if(lastBackup&&(!/^\d{4}-\d{2}-\d{2}$/.test(lastBackup)||dateKey(new Date(lastBackup+'T12:00:00'))!==lastBackup)) throw Error()
  const hiddenRoutinePeriods=copy.hiddenRoutinePeriods??[]
  if(!validList(hiddenRoutinePeriods,4)) throw Error()
  return {holidayPreset:true,lastBackup,remind:copy.remind!==false,focus:copy.focus,entries:copy.entries,theme:copy.theme??'dark',extra,hidden,library,routine,hiddenRoutinePeriods}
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
  app.innerHTML='<header>'+(back?'<button onclick="history.back()">'+icon(3)+' Zurück</button>':'<b class="brand">'+face(3,'#ffce55')+'Tagesform</b>')+(view===2?date:'')+'</header><main>'+[fortnightView,stats,entryView,settings,historyView][view]()+'<div role="status" id="message"></div></main>'+(data.focus?'<footer>'+(view===0||(view===2&&(editing||!data.entries[day]))?entryAction():'')+'<nav>'+nav+'</nav></footer>':'')
  const plot=$('.plot-scroll')
  if(plot)plot.scrollLeft=plot.scrollWidth*Number(plot.dataset.end)-plot.clientWidth
  if(view===4){ $('#query').value=filters.query; observeHistory() }
  document.querySelectorAll('[data-options]').forEach(el=>showOptions(Number(el.dataset.options)))
  syncSetup()

  if(view===0&&backupDue()) $('main').insertAdjacentHTML('afterbegin','<button class="remind" onclick="go(3);document.getElementById(&quot;last-export&quot;).scrollIntoView()">Monatliches Backup fällig · Zu den Einstellungen</button>')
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
