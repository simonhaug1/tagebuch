const kinds=['Gefühle','Aktivitäten','Besondere Ereignisse','Verdauung · Aktivitäten','Verdauung · Ereignisse']
const presets=[
  ['Glücklich','Gereizt','Traurig','Entspannt','Dankbar','Nervös'],
  ['Sport','Spaziergang','Arbeit','Freunde treffen','Lesen'],
  ['Geburtstag','Ausflug','Ferien','Erfolg','Streit'],
  ['Sport','Spaziergang','Lange gesessen'],
  ['Im Restaurant gegessen','Reise','Spät gegessen']
]
const rested=['Erschöpft','Etwas müde','Erholt','Sehr erholt']
const weekdays=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag']
const routineKeys=weekdays.flatMap((_,i)=>['bed'+i,'wake'+i])
const legacyKeys=['bedWeek','wakeWeek','bedEnd','wakeEnd']
const validTime=t=>typeof t==='string'&&(!t||/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
const validTags=a=>Array.isArray(a)&&a.every(t=>typeof t==='string'&&t.trim()&&t.length<=60)&&new Set(a.map(optionKey)).size===a.length
const validLibrary=a=>Array.isArray(a)&&[3,5].includes(a.length)&&a.every(validTags)
const tagKey=i=>'tags'+i
const tagList=i=>current()[tagKey(i)]||[]
function tagChoices(i) {
  return [...new Map([...(data.library||presets)[i],...tagList(i)].map(v=>[optionKey(v),v])).values()]
}
function tagFields(indices) {
  return indices.map(i=>'<h2>'+kinds[i].replace('Verdauung · ','')+'</h2><div class="tags">'+tagChoices(i).map((t,j)=>
    '<button style="--pick:'+palette[i]+'" aria-pressed="'+tagList(i).includes(t)+'" onclick="pickTag('+i+','+j+')">'+esc(t)+'</button>').join('')+
    '<button class="action" onclick="createTag('+i+',true)">+ Eigene Angabe</button></div>').join('')
}
function moodExtras(){
  return tagFields([0,1,2])+
    '<textarea aria-label="Stimmung ergänzen" placeholder="Was hat deine Stimmung beeinflusst?" rows="2" oninput="current().moodText=this.value">'+esc(current().moodText||'')+'</textarea>'
}
function pickTag(i,j) {
  const t=tagChoices(i)[j],a=tagList(i)
  current()[tagKey(i)]=a.includes(t)?a.filter(x=>x!==t):[...a,t]
  render()
}
function manageTags(gut=false) {
  return '<p class="sub">Änderungen betreffen die Schnellauswahl. Gespeicherte Tage behalten ihre ursprünglichen Angaben.</p>'+(gut?[3,4]:[0,1,2]).map(i=>
    '<h2>'+kinds[i]+'</h2>'+(data.library||presets)[i].map((t,j)=>
      '<div class="row tagrow"><span>'+esc(t)+'</span><button class="action" onclick="createTag('+i+',false,'+j+')">Ändern</button><button class="danger" onclick="deleteTag('+i+','+j+')">Löschen</button></div>'
    ).join('')+'<button class="action" onclick="createTag('+i+',false)">+ Hinzufügen</button>'
  ).join('')
}
function createTag(i,inEntry,j=-1) {
  const library=structuredClone(data.library||presets)
  const t=prompt(kinds[i]+' · Bezeichnung (max. 60 Zeichen)',library[i][j]||'')?.trim()
  if(!t) return
  if(t.length>60) return alert('Bitte auf 60 Zeichen kürzen.')
  const match=library[i].findIndex(v=>optionKey(v)===optionKey(t))
  if(match!==-1&&match!==j) return alert('Diese Angabe gibt es schon.')
  if(j<0) library[i].push(t)
  else library[i][j]=t
  if(!persist({...data,library})) return
  if(inEntry) {
    current()[tagKey(i)]=[...tagList(i).filter(v=>optionKey(v)!==optionKey(t)),t]
    render()
  } else $(i>=3?'#gut-editor':'#tag-editor').innerHTML=manageTags(i>=3)
}
function deleteTag(i,j) {
  const library=structuredClone(data.library||presets)
  if(!confirm('„'+library[i][j]+'“ aus der Schnellauswahl löschen?')) return
  library[i].splice(j,1)
  if(persist({...data,library})) $(i>=3?'#gut-editor':'#tag-editor').innerHTML=manageTags(i>=3)
}
function routineTimes(i) {
  return ['bed','wake'].map(k=>data.routine?.[k+i]??data.routine?.[k+(i<5?'Week':'End')]??'')
}
function routineForm() {
  return '<div id="routine"><h2>Übliche Schlafzeiten</h2><p class="sub">Es zählt der Aufwachtag. Montag steht für die Nacht von Sonntag auf Montag.</p>'+
    '<div class="routine-row"><span>Tag</span><span>Zubettgehen</span><span>Aufstehen</span></div>'+
    weekdays.map((name,i)=>'<div class="routine-row"><strong>'+name.slice(0,2)+'</strong>'+
      routineTimes(i).map((value,j)=>'<input type="time" onchange="saveRoutine()" id="'+routineKeys[i*2+j]+'" aria-label="'+name+' · '+(j?'Aufstehen':'Zubettgehen')+'" value="'+value+'">').join('')+'</div>').join('')+
    '<label class="routine-source">Zeiten kopieren von <select id="sourceDay">'+weekdays.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select></label>'+
    '<div class="tags"><button onclick="copyTimes(0,5)">Auf Mo–Fr</button><button onclick="copyTimes(5,7)">Auf Sa–So</button><button onclick="copyTimes(0,7)">Auf alle Tage</button></div><div role="status" id="routine-status"></div></div>'
}
function copyTimes(start,end) {
  const source=Number($('#sourceDay').value)
  const before=readRoutine()
  const values=['bed','wake'].map(k=>before[k+source])
  const status=$('#routine-status')
  if(!values.every(Boolean)) {
    status.textContent='Bitte für '+weekdays[source]+' beide Zeiten eintragen.'
    return
  }
  for(let i=start;i<end;i++) {
    $('#bed'+i).value=values[0]
    $('#wake'+i).value=values[1]
  }
  if(!saveRoutine()) {
    for(const k of routineKeys) $('#'+k).value=before[k]
    return
  }
  status.innerHTML='Zeiten übernommen. <button class="action">Rückgängig</button>'
  status.querySelector('button').onclick=()=>{
    for(const k of routineKeys) $('#'+k).value=before[k]
    saveRoutine()
  }
}
// Align new scores with the zero-based, single-choice mood value.
const scoreKeys={0:0,3:'sleepScore',2:'gutScore',8:'cycleScore'}
function aspectFace(k,j) {
  if(k===0) return face(j)
  if(k===cycleFocus)return uterusFace(j)
  const sleeping=k===3
  const silhouette=sleeping
    ? '<circle cx="48" cy="60" r="38"/><path fill="#a8bcff" d="M9 49Q10 12 50 6Q77 2 92 31Q75 22 76 39Z"/><path fill="#f1f4ff" d="M7 44Q33 25 81 33L84 45Q41 39 9 56Z"/><circle fill="#fff" cx="91" cy="31" r="7"/><path fill="#fff" stroke="none" d="m39 12 3 6 7 1-5 5 1 6-6-3-6 3 1-6-5-5 7-1Z"/>'
    : '<path d="M32 4H45V20Q45 31 55 25C81 10 101 39 93 65Q83 94 55 89Q32 82 28 76Q18 74 18 94H5Q1 58 25 56Q43 56 36 40Q31 32 32 4Z"/><path d="M65 30Q78 26 85 42" fill="none" stroke="#fff" opacity=".7"/>'
  const mouth=['M-14 14Q0 -1 14 14','M-10 13Q0 6 10 13','M-9 11H9','M-12 8Q0 22 12 8','M-13 7H13Q0 29-13 7Z'][j]
  const eyes=sleeping
    ? (j<2?'M-22 -6l10 4-10 3M22 -6l-10 4 10 3':'M-23 -5q6 8 12 0M11 -5q6 8 12 0')
    : (j<3?'M-13 -6v5M13 -6v5':'M-19 -2q6-9 12 0M7 -2q6-9 12 0')
  return '<svg aria-hidden="true" viewBox="0 0 100 100" stroke="#202b40" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="'+colors[j]+'">'+silhouette+
    '<g transform="'+(sleeping?'translate(48 64)':'translate(64 58) scale(.88)')+'" stroke-width="5"><path fill="none" d="'+eyes+'"/><path fill="'+(j===4?'#202b40':'none')+'" d="'+mouth+'"/></g></svg>'
}
function scale(k) {
  const selected=current()[scoreKeys[k]]?.[0]
  return '<div id="rating'+k+'" class="choices rating">'+options[0].map((label,j)=>
    '<button aria-label="'+labels[k]+' · '+(j+1)+' · '+label+'" aria-pressed="'+(j===selected)+'" style="--pick:'+colors[j]+'" onclick="rate('+k+','+j+')">'+aspectFace(k,j)+'<span>'+(j+1)+'</span></button>'
  ).join('')+'</div><div class="row"><small>Sehr schlecht</small><small>Sehr gut</small></div>'
}
function rate(k,j) {
  const key=scoreKeys[k]
  current()[key]=current()[key]?.[0]===j?[]:[j]
  render()
  const button=document.querySelectorAll('#rating'+k+' button')[j]
  button.focus({preventScroll:true})
  if(current()[key].length&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    button.querySelector('svg').animate([{transform:'scale(.88)'},{transform:'scale(1.09)'},{transform:'scale(1)'}],{duration:230,easing:'ease-out'})
}
function suggestedTimes(d) {
  return routineTimes((new Date(d+'T12:00:00').getDay()+6)%7)
}
function timeMode(mode) {
  const e=current()
  const [bed,wake]=suggestedTimes(day)
  if(mode==='usual') {e.bed=bed;e.wake=wake}
  if(mode==='skip') {delete e.bed;delete e.wake}
  if(mode==='other'&&!e.customTime&&e.bed===bed&&e.wake===wake) {delete e.bed;delete e.wake}
  e.customTime=mode==='other'
  render()
}
// Minutes relative to midnight on the wake-up date.
function clockMinutes(t) {
  return typeof t==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
    ? Number(t.slice(0,2))*60+Number(t.slice(3)) : NaN
}
function usualNight(d) {
  const [bed,wake]=suggestedTimes(d)
  const start=clockMinutes(bed),end=clockMinutes(wake)
  const overnight=Number.isFinite(end)?start>end:start>=720
  return [overnight?start-1440:start,end]
}
function nightSpan(e) {
  const start=clockMinutes(e?.bed),end=clockMinutes(e?.wake)
  if(!Number.isFinite(start+end)||start===end)return null
  const duration=(end-start+1440)%1440
  const score=e.sleepScore?.[0]
  return {start:end-duration,end,duration,color:colors[score]||'#989faa',rating:options[0][score]||'Ohne Bewertung'}
}
function timeInBed(n) {
  return [n>=60?Math.floor(n/60)+' Std.':'',n%60?n%60+' Min.':''].filter(Boolean).join(' ')
}
function nightScale(spans) {
  const from=Math.min(-360,...spans.map(s=>Math.floor(s.start/360)*360))
  const to=Math.max(720,...spans.map(s=>Math.ceil(s.end/360)*360))
  const percent=n=>100*n/(to-from)+'%'
  const step=to-from>1440?720:360
  let ticks=''
  for(let t=Math.ceil(from/step)*step;t<=to;t+=step) {
    ticks+='<span style="left:'+percent(t-from)+'">'+String((t/60+24)%24).padStart(2,'0')+'</span>'
  }
  return {
    from,to,step,
    axis:'<div class="night-axis" aria-hidden="true">'+ticks+'</div>',
    bar:(s,usual=[])=>'<span class="night-track" aria-hidden="true" style="--midnight:'+percent(-from)+'"><i style="background:'+s.color+';left:'+percent(s.start-from)+';width:'+percent(s.duration)+'"></i>'+
      usual.filter(Number.isFinite).map(t=>'<span class="usual-mark" style="left:'+percent(t-from)+'"></span>').join('')+'</span>'
  }
}
function nightPreview(e) {
  const span=nightSpan(e)
  if(!span)return ''
  const scale=nightScale([span])
  return '<div class="night-preview s1"><div class="row"><span>Zeit im Bett</span><strong>'+timeInBed(span.duration)+'</strong></div>'+
    scale.bar(span)+scale.axis+'</div>'
}
function usualLines(times,from,to) {
  const paths=[0,1].map(k=>{
    let path='',connected=false
    times.forEach((pair,i)=>{
      const t=pair[k]
      if(!Number.isFinite(t)){connected=false;return}
      const y=100*(t-from)/(to-from)
      path+=(connected?'V'+y:'M'+i+' '+y)+'H'+(i+1)
      connected=true
    })
    return path
  }).join('')
  return paths?'<svg class="usual-lines" viewBox="0 0 '+times.length+' 100" preserveAspectRatio="none"><path d="'+paths+'"/><path d="'+paths+'"/></svg>':''
}
function nightOverview(days,{from,to,step},usual) {
  if(period===2)return ''
  const y=t=>100*(t-from)/(to-from)+'%'
  let grid=''
  for(let t=Math.ceil(from/step)*step;t<=to;t+=step){
    grid+='<span style="top:'+y(t)+'">'+String((t/60+24)%24).padStart(2,'0')+'</span>'
  }
  const bars=days.map(d=>{
    const e=data.entries[d],s=nightSpan(e)
    return s?'<i title="'+fmt(d)+' · '+e.bed+'–'+e.wake+' · '+s.rating+'" style="background:'+s.color+';top:'+y(s.start)+';height:'+100*s.duration/(to-from)+'%"></i>':'<i></i>'
  }).join('')
  const dates=[0,.333,.667,1].map(f=>days[Math.round(f*(days.length-1))])
  return '<div class="night-overview" aria-hidden="true">'+grid+bars+usualLines(days.map(d=>usual.get(d)),from,to)+'</div><div class="night-dates" aria-hidden="true">'+
    dates.map(d=>'<span>'+d.slice(8)+'.'+d.slice(5,7)+'.</span>').join('')+'</div>'
}
function toggleRoutineLines(button) {
  const hiddenRoutinePeriods=new Set(data.hiddenRoutinePeriods)
  const visible=hiddenRoutinePeriods.has(period)
  if(visible)hiddenRoutinePeriods.delete(period)
  else hiddenRoutinePeriods.add(period)
  if(persist({...data,hiddenRoutinePeriods:[...hiddenRoutinePeriods]}))
    button.setAttribute('aria-pressed',String(visible))
}
function nightChart(days) {
  const nights=days.map(d=>({d,span:nightSpan(data.entries[d])})).filter(n=>n.span).reverse()
  if(!nights.length)return ''
  const usual=new Map((period===2?nights.map(n=>n.d):days).map(d=>[d,usualNight(d)]))
  const times=[...usual.values()].flat().filter(Number.isFinite)
  const scale=nightScale(nights.map(n=>n.span).concat(times.map(t=>({start:t,end:t}))))
  const mean=Math.round(nights.reduce((sum,n)=>sum+n.span.duration,0)/nights.length)
  return '<section class="night-chart s1"><h2>Schlafzeiten</h2><p class="sub">Ø '+timeInBed(mean)+' im Bett · '+nights.length+(nights.length===1?' Nacht':' Nächte')+'</p>'+
    (times.length?'<button type="button" class="usual-key" aria-pressed="'+!data.hiddenRoutinePeriods?.includes(period)+'" onclick="toggleRoutineLines(this)">Übliche Schlafzeiten</button>':'')+
    nightOverview(days,scale,usual)+
    '<div class="night-grid"><small>Datum</small>'+scale.axis+'<small>Dauer</small></div><div class="night-list">'+
    nights.map(({d,span})=>{
      const e=data.entries[d],range=e.bed+'–'+e.wake
      const routine=suggestedTimes(d).map((t,i)=>Number.isFinite(usual.get(d)[i])?', '+(i?'übliches Aufwachen ':'übliches Zubettgehen ')+t:'').join('')
      return '<button class="night-grid" onclick="openDay(&quot;'+d+'&quot;)" aria-label="'+fmt(d)+', '+range+' Uhr, '+timeInBed(span.duration)+' im Bett, Schlaf: '+span.rating+routine+'">'+
        '<span>'+d.slice(8)+'.'+d.slice(5,7)+'.</span><span>'+scale.bar(span,usual.get(d))+'<small>'+range+'</small></span><span>'+timeInBed(span.duration)+'</span></button>'
    }).join('')+'</div></section>'
}
function updateNight(key,value) {
  current()[key]=value
  $('#night-preview').innerHTML=nightPreview(current())
}
function sleepFields() {
  const e=current(),times=suggestedTimes(day),has=times.some(Boolean)
  const filled=!!(e.bed||e.wake)
  const other=e.customTime||(filled&&((e.bed||'')!==times[0]||(e.wake||'')!==times[1]))
  const usual=filled&&!other
  return '<h2>Wie erholt warst du am Morgen?</h2><div class="tags">'+
    rested.map(t=>'<button style="--pick:#aacdff" aria-pressed="'+(e.rest===t)+'" onclick="current().rest=current().rest===this.textContent?&quot;&quot;:this.textContent;render()">'+t+'</button>').join('')+
    '</div><h2>Schlafzeiten <small>· optional</small></h2>'+
    (has?'<p class="sub">Nacht auf '+new Date(day+'T12:00:00').toLocaleDateString('de-DE',{weekday:'long'})+' · '+(times[0]||'–')+' bis '+(times[1]||'–')+' Uhr</p>':'')+
    '<div class="tags">'+(has?'<button aria-pressed="'+usual+'" style="--pick:#94e1b4" onclick="timeMode(&quot;usual&quot;)">Zeiten übernehmen</button>':'')+
    '<button aria-pressed="'+!!other+'" style="--pick:#aacdff" onclick="timeMode(&quot;other&quot;)">'+(has?'Andere Zeiten':'Zeiten eintragen')+'</button>'+
    (other||filled?'<button onclick="timeMode(&quot;skip&quot;)">Ohne Zeiten</button>':'')+'</div>'+
    (other?'<div class="times">'+['bed','wake'].map((k,i)=>'<label>'+['Zubettgehen','Aufwachen'][i]+'<input id="'+k+'" type="time" value="'+(e[k]||'')+'" oninput="updateNight(this.id,this.value)"></label>').join('')+'</div>':'')+
    '<div id="night-preview" aria-live="polite">'+nightPreview(e)+'</div>'+
    '<h2>Schlafqualität</h2>'+choices(3)
}
function digestion() {
  return '<h2>Beschwerden</h2><div class="tags"><button style="--pick:#94e1b4" aria-pressed="'+!!current()[2]?.includes(0)+'" onclick="choose(2,0)">Keine Beschwerden</button>'+
    choiceButtons(2)+
    '<button class="action" onclick="newSymptom()">+ Beschwerde</button></div>'+tagFields([3,4])
}

let period=1,anchor=new Date()
let visibleScores=new Set()
function toggleSeries(k) {
  if(!selectedAreas().includes(k)) return
  if(visibleScores.has(k)) {
    if(visibleScores.size===1) return
    visibleScores.delete(k)
  } else visibleScores.add(k)
  const expanded=document.querySelector('#values')?.open
  const oldPlot=$('.plot-scroll')
  const position=oldPlot?(oldPlot.scrollLeft+oldPlot.clientWidth/2)/oldPlot.scrollWidth:null
  render()
  const plot=$('.plot-scroll')
  if(plot&&position!==null)plot.scrollLeft=plot.scrollWidth*position-plot.clientWidth/2
  if(expanded && $('#values')) $('#values').open=true
  document.getElementById('series-'+k)?.focus({preventScroll:true})
}
function shiftPeriod(n) {
  if(period===0) anchor.setDate(anchor.getDate()+7*n)
  if(period===1) anchor=new Date(anchor.getFullYear(),anchor.getMonth()+n,1)
  if(period===2) anchor=new Date(anchor.getFullYear()+n,0,1)
  render()
}
function calendarFaces(selected,values) {
  return '<span class="calendar-faces" aria-hidden="true">'+values.map((v,i)=>
    v===undefined?'<i></i>':aspectFace(selected[i],v)
  ).join('')+'</span>'
}
function scoreCalendar(days,selected) {
  const first=(new Date(days[0]+'T12:00:00').getDay()+6)%7
  const now=today()
  const multi=selected.length>1
  const names=selected.map(k=>labels[k])
  const shades=colors
  const key=shades.map((c,i)=>'<span style="background:'+c+'">'+(i+1)+'</span>').join('')
  const cells=days.map(d=>{
    const values=selected.map(k=>data.entries[d]?.[scoreKeys[k]]?.[0])
    const label=fmt(d)+(cycleEnabled()?' '+cycleItems(data.entries[d]).join(' '):'')+' · '+values.map((v,i)=>names[i]+': '+(v===undefined?'–':v+1)).join(', ')
    const fill=!multi&&values[0]!==undefined?' style="background:'+shades[values[0]]+';color:#182026"':''
    const faces=multi&&d<=now?calendarFaces(selected,values):''
    return '<button title="'+label+'" aria-label="'+label+'" '+(d>now?'disabled ':d===now?'aria-current="date" ':'')+fill+
      ' onclick="openDay(&quot;'+d+'&quot;)">'+Number(d.slice(-2))+cycleMark(data.entries[d])+faces+(!multi&&values[0]!==undefined?aspectFace(selected[0],values[0]):'')+'</button>'
  }).join('')
  return '<div class="score-month'+(multi?' multi':'')+'"><small>'+(multi?'Von links nach rechts · '+names.join(' / ') :(names[0]||'Zyklus'))+'</small>'+
    '<div class="calendar">'+['Mo','Di','Mi','Do','Fr','Sa','So'].map(t=>'<small>'+t+'</small>').join('')+
    '<span></span>'.repeat(first)+cells+'</div>'+(selected.length?'<div class="score-key"><small>Sehr schlecht</small>'+key+'<small>Sehr gut</small></div>'+
    '<small>'+(multi?'Grauer Punkt':'Grau')+' · keine Bewertung</small>':'')+(cycleEnabled()?'<small class="cycle-key">Punkt · Blutung &nbsp; Ring · Beginn &nbsp; Quadrat · Ende</small>':'')+'</div>'
}
function cycleBands(days,step,height) {
  if(!cycleEnabled()||period===2)return ''
  const spans=[...periodLengths()].map(([end,length])=>[Date.parse(end)-(length-1)*86400000,Date.parse(end)])
  const marked=days.map(d=>{
    const e=data.entries[d]
    if(e?.flow?.[0]===0)return false
    const time=Date.parse(d)
    return bleeding(e)||spans.some(([start,end])=>start<=time&&time<=end)
  })
  let bands=''
  for(let i=0;i<days.length;i++){
    if(!marked[i])continue
    const first=i
    while(marked[i+1])i++
    const range=fmt(days[first])+(i===first?'':' bis '+fmt(days[i]))
    bands+='<rect class="cycle-band" x="'+first*step+'" y="0" width="'+(i-first+1)*step+'" height="'+height+'" rx="5"><title>Periode oder Blutung · '+range+'</title></rect>'
  }
  return bands
}
function comparison(buckets,title,days) {
  const series=allAreas.map(k=>buckets.map(keys=>{
    const values=keys.map(d=>data.entries[d]?.[scoreKeys[k]]?.[0]).filter(Number.isInteger)
    return values.length?1+values.reduce((sum,x)=>sum+x,0)/values.length:null
  }))
  const n=buckets.length
  const indices=allAreas.map((_,s)=>s).filter(s=>visibleScores.has(allAreas[s]))
  const size=period===0?25:period===2?19:17
  // Keep each symbol at its true height. Spread coinciding values along the date axis.
  const offsets=buckets.map((_,i)=>{
    const slots={}
    const active=indices.filter(s=>series[s][i]!==null).sort((a,b)=>series[a][i]-series[b][i])
    const groups=[]
    for(const s of active){
      const last=groups.at(-1)
      if(last&&(series[s][i]-series[last.at(-1)][i])*43<size)last.push(s)
      else groups.push([s])
    }
    for(const group of groups)group.forEach((s,j)=>slots[s]=[j-(group.length-1)/2,group.length])
    return slots
  })
  const available=Math.min(510,document.documentElement.clientWidth)
  const plotWidth=available-(available<=355?32:44)-18
  const step=period===3?Math.max(38,indices.length*14):period===1?(indices.length===1?24:indices.length===4?52:38):Math.max(period===0?38:30,plotWidth/n)
  const width=n*step, base=211
  const bands=cycleBands(days,step,base)
  const x=i=>step*(i+.5),y=v=>18+(5-v)*43
  const tick=i=>period===0?['Mo','Di','Mi','Do','Fr','Sa','So'][i]:period===2?'JFMAMJJASOND'[i]:period===3?days[i].slice(5).split('-').reverse().join('.'):i+1
  const grid=[1,2,3,4,5].map(v=>'<path stroke="currentColor" opacity=".2" d="M0 '+y(v)+'H'+width+'"/>').join('')
  const axis=[1,2,3,4,5].map(v=>'<text x="1" y="'+(y(v)+4)+'">'+v+'</text>').join('')
  let areas='',lines='',points='',last=-1
  for(const s of indices){
    const values=series[s],k=allAreas[s]
    let path='',fill='',stops=''
    values.forEach((v,i)=>{
      if(v===null)return
      last=Math.max(last,i)
      const px=x(i),py=y(v),j=Math.round(v)-1
      const [slot,count]=offsets[i][s]
      const d=Math.min(size,(step-2)/count)
      const cx=px+slot*d
      const start=!i||values[i-1]===null
      path+=(start?'M':'L')+px+' '+py+' '
      fill+=(start?'M'+px+' '+base+' ':'')+'L'+px+' '+py+' '
      if(i===n-1||values[i+1]===null)fill+='L'+px+' '+base+'Z '
      stops+='<stop offset="'+px/width+'" stop-color="'+colors[j]+'"/>'
      const smile=aspectFace(k,j).replace('<svg ', '<svg x="'+(cx-d/2)+'" y="'+(py-d/2)+'" width="'+d+'" height="'+d+'" ')
      points+='<g class="chart-face"><title>'+labels[k]+' · '+buckets[i][0]+' · '+v.toFixed(1)+'</title>'+smile+'</g>'
    })
    const id='area-'+k
    areas+='<defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="0" x2="'+width+'" y1="0" y2="0">'+stops+'</linearGradient></defs><path d="'+fill+'" fill="url(#'+id+')" opacity="'+(.34/indices.length)+'"/>'
    lines+='<path class="series s'+s+'" d="'+path+'" stroke="currentColor" stroke-width="2" stroke-dasharray="'+['none','7 4','2 3','9 3 2 3'][s]+'" fill="none"/>'
  }
  const columns=buckets.map((_,i)=>'<text text-anchor="middle" x="'+x(i)+'" y="228">'+tick(i)+'</text>').join('')
  const totals=allAreas.map((k,i)=>{
    if(!selectedAreas().includes(k)) return ''
    const on=visibleScores.has(k)
    const scores=days.map(d=>data.entries[d]?.[scoreKeys[k]]?.[0]).filter(Number.isInteger)
    const average=scores.reduce((a,b)=>a+b,0)/scores.length
    const smile=on&&scores.length?aspectFace(k,Math.round(average)):''
    const mean=scores.length?(1+average).toFixed(1).replace('.',','):'–'
    return '<button type="button" id="series-'+k+'" class="s'+i+'" aria-pressed="'+on+'" aria-disabled="'+(on&&visibleScores.size===1)+'" onclick="toggleSeries('+k+')"><b>'+labels[k]+'</b>'+
      (on?'<strong>'+smile+' Ø '+mean+'</strong><small>'+scores.length+(scores.length===1?' Tag':' Tage')+'</small>':'<span>Einblenden</span>')+'</button>'
  }).join('')
  const selected=allAreas.filter(k=>visibleScores.has(k))
  const shown=series.filter((_,i)=>visibleScores.has(allAreas[i]))
  const filters='<div class="averages" role="group" aria-label="Sichtbare Aspekte">'+totals+'</div>'+
    (period===1?scoreCalendar(days,selected):'')
  if(!shown.some(line=>line.some(v=>v!==null))) return filters+missingRatings(days,days.map(d=>data.entries[d]).filter(Boolean))
  const table=buckets.map((keys,i)=>'<tr><th>'+(period===2?new Date(keys[0]+'T12:00:00').toLocaleDateString('de-DE',{month:'short'}):keys[0].slice(5).split('-').reverse().join('.')+'.')+'</th>'+shown.map(line=>'<td>'+(line[i]===null?'–':line[i].toLocaleString('de-DE',{maximumFractionDigits:1}))+'</td>').join('')+'</tr>').join('')
  return filters+'<div class="plot"><svg class="plot-axis" viewBox="0 0 18 235" aria-hidden="true">'+axis+'</svg>'+
    '<div class="plot-scroll" tabindex="0" data-end="'+((last+1)/n)+'"><svg class="combined" style="min-width:'+width+'px" role="img" aria-label="'+selected.map(k=>labels[k]).join(', ')+' · '+title+'" viewBox="0 0 '+width+' 235" preserveAspectRatio="none">'+bands+areas+grid+columns+lines+points+'</svg></div></div>'+
    (bands?'<small class="band-key">Periode oder Blutung inkl. Schmierblutung</small>':'')+
    '<p class="sub">'+(period===2?'Monatsmittelwerte':'Tageswerte')+' von 1 bis 5. Fehlende Bewertungen bleiben leer.'+(width>plotWidth+1?' Seitlich wischen für weitere Werte.':'')+'</p>'+
    '<details id="values"><summary>Werte anzeigen</summary><table><thead><tr><th>'+(period===2?'Monat':'Tag')+'</th>'+selected.map(k=>'<th>'+labels[k]+'</th>').join('')+'</tr></thead><tbody>'+table+'</tbody></table></details>'
}

function missingRatings(days,rows) {
  const selected=[...visibleScores]
  const last=Object.keys(data.entries).sort().reverse().find(d=>selected.some(k=>data.entries[d][scoreKeys[k]]?.length))
  const message=rows.length?'Für die gespeicherten Tage fehlt hier eine Bewertung auf der Skala von 1 bis 5.':'In diesem Zeitraum gibt es noch keine Einträge.'
  const action=last?'<button class="action" onclick="if(period===3)period=1;anchor=new Date(&quot;'+last+'T12:00:00&quot;);render()">Letzte Bewertung · '+last.split('-').reverse().join('.')+'</button>':'<button class="action" onclick="openDay(today())">Heute öffnen</button>'
  const links=visibleScores.has(3)&&rows.some(e=>nightSpan(e))?'':days.filter(d=>data.entries[d]).map(d=>'<button class="date-row" onclick="openDay(&quot;'+d+'&quot;)">'+fmt(d)+icon(2)+'</button>').join('')
  return '<p class="sub">'+message+'</p>'+action+(links?'<h2>Gespeicherte Tage</h2>'+links:'')
}
function observations(rows,start) {
  if(period===0)return ''
  const parts=[]
  const value=(e,k)=>e[scoreKeys[k]]?.[0]
  const scores=(list,k)=>list.map(e=>value(e,k)).filter(Number.isInteger)
  const mean=a=>1+a.reduce((sum,x)=>sum+x,0)/a.length
  const decimal=n=>n.toFixed(1).replace('.',',')
  const add=(title,text)=>parts.push('<div class="observation"><strong>'+title+'</strong><p>'+text+'</p></div>')
  if(visibleScores.has(0)&&visibleScores.has(3)) {
    const good=scores(rows.filter(e=>value(e,3)>=3),0)
    const bad=scores(rows.filter(e=>value(e,3)<=1),0)
    if(Math.min(good.length,bad.length)>=5)
      add('Schlaf und Stimmung','Stimmung nach gutem Schlaf (4–5) im Schnitt '+decimal(mean(good))+' von 5 an '+good.length+' Tagen. Nach schlechtem Schlaf (1–2) waren es '+decimal(mean(bad))+' an '+bad.length+' Tagen.')
  }
  if(visibleScores.has(2)) {
    const activities=e=>[...(e.tags1||[]),...(e.tags3||[])]
    const known=rows.filter(e=>e[2]?.length&&activities(e).length)
    const sport=e=>activities(e).some(t=>optionKey(t)==='sport')
    const yes=known.filter(sport),other=known.filter(e=>!sport(e))
    const free=list=>list.filter(e=>e[2].includes(0)).length+' von '+list.length
    if(Math.min(yes.length,other.length)>=5)
      add('Sport und Verdauung','Keine Beschwerden an '+free(yes)+' Tagen mit Sport und an '+free(other)+' Tagen mit anderen Aktivitäten ohne Sporteintrag.')
  }
  if(period===1) {
    const previous=new Date(start.getFullYear(),start.getMonth()-1,1,12)
    const month=previous.toLocaleDateString('de-DE',{month:'long'})
    const prefix=dateKey(previous).slice(0,7)
    const past=Object.keys(data.entries).filter(d=>d.startsWith(prefix)).map(d=>data.entries[d])
    for(const k of visibleScores) {
      const a=scores(rows,k),b=scores(past,k)
      if(Math.min(a.length,b.length)<5)continue
      const diff=Math.round((mean(a)-mean(b))*10)/10
      add(labels[k]+' · '+(diff===0?'unverändert':(diff>0?'+':'')+decimal(diff)),'Ø '+decimal(mean(a))+' an '+a.length+' Tagen im gewählten Monat. Im '+month+' lag der Schnitt bei '+decimal(mean(b))+' an '+b.length+' Tagen.')
    }
  }
  if(!parts.length&&period!==1&&!visibleScores.has(2)&&!(visibleScores.has(0)&&visibleScores.has(3)))return ''
  return '<section class="insights"><h2>Vergleiche</h2>'+parts.join('')+
    '<p class="sub">Ab 5 passenden Tagen je Gruppe. '+(parts.length?'Die Werte beschreiben deine Einträge und belegen keine Ursache.':'Für den Vergleich fehlen noch Angaben.')+'</p></section>'
}
function rollingStart(date) {
  const y=date.getFullYear(),m=date.getMonth()-3
  return new Date(y,m,Math.min(date.getDate(),new Date(y,m+1,0).getDate()),12)
}
function stats() {
  if(period===3)anchor=new Date()
  const y=anchor.getFullYear(),m=anchor.getMonth()
  const start=new Date(y,m,anchor.getDate()-(anchor.getDay()+6)%7,12)
  if(period===3)start.setTime(rollingStart(anchor).getTime())
  else if(period>0) start.setFullYear(y,period===1?m:0,1)
  const end=new Date(start)
  if(period===3)end.setFullYear(y,m,anchor.getDate()+1)
  else if(period===0) end.setDate(start.getDate()+7)
  else end.setMonth(start.getMonth()+(period===1?1:12))
  const days=[]
  for(let d=new Date(start);d<end;d.setDate(d.getDate()+1)) days.push(dateKey(d))
  const rows=days.map(d=>data.entries[d]).filter(Boolean)
  const score=e=>e[0]?.length?e[0][0]+1:null
  const lastDay=new Date(days[days.length-1]+'T12:00:00')
  const fmtShort=d=>d.toLocaleDateString('de-DE',{day:'numeric',month:'short'})
  const title=period===1?anchor.toLocaleDateString('de-DE',{month:'long',year:'numeric'}):period===2?y:
    fmtShort(start)+(start.getFullYear()!==lastDay.getFullYear()?' '+start.getFullYear():'')+' – '+fmtShort(lastDay)+' '+lastDay.getFullYear()
  const buckets=period===2?Array.from({length:12},(_,i)=>days.filter(d=>+d.slice(5,7)===i+1)):days.map(d=>[d])
  function rank(i) {
    const counts=new Map()
    for(const e of rows) {
      if(i&&!score(e)) continue
      for(const name of e[tagKey(i)]||[]) {
        const c=counts.get(name)||{name,n:0,good:0}
        c.n++
        if(score(e)>=4)c.good++
        counts.set(name,c)
      }
    }
    return [...counts.values()].sort((a,b)=>(i?b.good/b.n-a.good/a.n:0)||b.n-a.n).map(c=>
      '<div class="row tagrow"><span>'+esc(c.name)+'</span><strong>'+(i?c.good+' von '+c.n+' · '+Math.round(100*c.good/c.n)+' %':c.n+(c.n===1?' Tag':' Tage'))+'</strong></div>').join('')||'<p class="sub">Keine Angaben im Zeitraum.</p>'
  }
  const controls='<div class="themes periods">'+[['Woche',0],['Monat',1],['3 Monate',3],['Jahr',2]].map(([t,i])=>'<button aria-pressed="'+(period===i)+'" onclick="period='+i+';anchor=new Date();render()">'+t+'</button>').join('')+'</div>'+
    (period===3?'<div class="rolling-range"><strong>'+title+'</strong></div>':
    '<div class="row"><button aria-label="Zurück" onclick="shiftPeriod(-1)">'+icon(3)+'</button><strong>'+title+'</strong><button aria-label="Vor" '+(dateKey(end)>today()?'disabled':'')+' onclick="shiftPeriod(1)">'+icon(2)+'</button></div>')
  let html='<h1>Auswertungen</h1>'+controls+
    (visibleScores.size?comparison(buckets,title,days)+observations(rows,start):period===1?scoreCalendar(days,[]):'')+
    (visibleScores.has(3)?nightChart(days):'')+
    (cycleEnabled()?cycleStats(days)+cycleComparison(days):'')
  if(visibleScores.has(0)) {
    if(rows.some(e=>e.tags0?.length)) html+='<h2>Häufigste Gefühle</h2>'+rank(0)
    if(rows.some(e=>score(e)&&e.tags1?.length)) html+='<h2>Aktivitäten an guten Tagen</h2><p class="sub">Anteil mit „Gut“ oder „Sehr gut“ an allen bewerteten Tagen mit dieser Aktivität.</p>'+rank(1)
  }
  if(visibleScores.has(2)&&Object.values(data.entries).some(e=>e[1]?.length&&e[2]?.length)) {
    html+='<details><summary>Frühere Ernährungsangaben vergleichen</summary><div id="food-stats">'+foodStats()+'</div></details>'
  }
  return html
}
