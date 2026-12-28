const kinds=['Gefühle','Aktivitäten','Besondere Ereignisse']
const presets=[
  ['Glücklich','Gereizt','Traurig','Entspannt','Dankbar','Nervös'],
  ['Sport','Spaziergang','Arbeit','Freunde treffen','Lesen'],
  ['Geburtstag','Ausflug','Erfolg','Streit']
]
const rested=['Erschöpft','Etwas müde','Erholt','Sehr erholt']
const routineKeys=['bedWeek','wakeWeek','bedEnd','wakeEnd']
const validTime=t=>typeof t==='string'&&(!t||/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
const validTags=a=>Array.isArray(a)&&a.every(t=>typeof t==='string'&&t.trim()&&t.length<=60)&&new Set(a.map(optionKey)).size===a.length
const validLibrary=a=>Array.isArray(a)&&a.length===3&&a.every(validTags)
const tagKey=i=>'tags'+i
const tagList=i=>current()[tagKey(i)]||[]
function tagChoices(i) {
  return [...new Map([...(data.library||presets)[i],...tagList(i)].map(v=>[optionKey(v),v])).values()]
}
function moodExtras() {
  return kinds.map((name,i)=>'<h2>'+name+'</h2><div class="tags">'+tagChoices(i).map((t,j)=>
    '<button style="--pick:'+palette[i]+'" aria-pressed="'+tagList(i).includes(t)+'" onclick="pickTag('+i+','+j+')">'+esc(t)+'</button>').join('')+
    '<button class="action" onclick="createTag('+i+',true)">+ Eigene Angabe</button></div>').join('')+
    '<textarea aria-label="Stimmung ergänzen" placeholder="Was hat deine Stimmung beeinflusst?" rows="2" oninput="current().moodText=this.value">'+esc(current().moodText||'')+'</textarea>'
}
function pickTag(i,j) {
  const t=tagChoices(i)[j],a=tagList(i)
  current()[tagKey(i)]=a.includes(t)?a.filter(x=>x!==t):[...a,t]
  render()
}
function manageTags() {
  return '<p class="sub">Änderungen betreffen die Schnellauswahl. Gespeicherte Tage behalten ihre ursprünglichen Angaben.</p>'+kinds.map((title,i)=>
    '<h2>'+title+'</h2>'+(data.library||presets)[i].map((t,j)=>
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
  } else $('#tag-editor').innerHTML=manageTags()
}
function deleteTag(i,j) {
  const library=structuredClone(data.library||presets)
  if(!confirm('„'+library[i][j]+'“ aus der Schnellauswahl löschen?')) return
  library[i].splice(j,1)
  if(persist({...data,library})) $('#tag-editor').innerHTML=manageTags()
}
function routineForm() {
  return '<div id="routine"><h2>Übliche Schlafzeiten</h2><p class="sub">Optional für die Nacht vor dem jeweiligen Aufwachtag.</p>'+
    ['Montag bis Freitag','Samstag und Sonntag'].map((title,i)=>'<strong>'+title+'</strong><div class="times">'+
      ['Zubettgehen','Aufstehen'].map((label,j)=>{
        const key=routineKeys[i*2+j]
        return '<label>'+label+'<input id="'+key+'" type="time" value="'+(data.routine?.[key]||'')+'"></label>'
      }).join('')+'</div>').join('')+'</div>'
}
function sleepFields() {
  const e=current(),weekend=[0,6].includes(new Date(day+'T12:00:00').getDay())
  const times=routineKeys.slice(weekend?2:0,weekend?4:2).map(k=>data.routine?.[k]||'')
  return choices(3)+'<h2>Wie erholt warst du am Morgen?</h2><div class="tags">'+
    rested.map(t=>'<button style="--pick:#aacdff" aria-pressed="'+(e.rest===t)+'" onclick="current().rest=current().rest===this.textContent?&quot;&quot;:this.textContent;render()">'+t+'</button>').join('')+
    '</div><details '+(e.bed||e.wake?'open':'')+'><summary>Schlafzeiten ergänzen</summary><div class="times">'+
    ['bed','wake'].map((k,i)=>'<label>'+['Zubettgehen','Aufwachen'][i]+'<input id="'+k+'" type="time" value="'+(e[k]||'')+'" onchange="current().'+k+'=this.value"></label>').join('')+'</div>'+
    (times.some(Boolean)?'<button class="action" onclick="useTimes()">Übliche Zeiten übernehmen ('+times.join(' – ')+')</button>':'')+'</details>'
}
function useTimes(){
  const offset=[0,6].includes(new Date(day+'T12:00:00').getDay())?2:0
  ;['bed','wake'].forEach((k,i)=>{
    const value=data.routine[routineKeys[offset+i]]
    if(value) current()[k]=value
  })
  render()
}
function digestion() {
  const a=current()[2]||[],yes=!!a.length&&!a.includes(0)||current().digestYes
  return '<div class="tags"><button style="--pick:#94e1b4" aria-pressed="'+a.includes(0)+'" onclick="current()[2]=[0];delete current().digestYes;render()">Keine Beschwerden</button>'+
    '<button style="--pick:#ffd587" aria-pressed="'+!!yes+'" onclick="if(current()[2]?.includes(0))current()[2]=[];current().digestYes=true;render()">Ja, Beschwerden</button></div>'+
    (yes?'<h2>Welche Beschwerden?</h2>'+choices(2):'')
}
function extraSummary(e) {
  return kinds.map((t,i)=>e[tagKey(i)]?.length?'<p>'+t+' · '+esc(e[tagKey(i)].join(', '))+'</p>':'').join('')+
    (e.moodText?'<p>'+esc(e.moodText)+'</p>':'')+(e.rest?'<p>Morgens · '+esc(e.rest)+'</p>':'')+
    (e.bed?'<p>Zubettgehen · '+e.bed+'</p>':'')+(e.wake?'<p>Aufwachen · '+e.wake+'</p>':'')
}

let period=0,anchor=new Date(),analysisTab=0
function shiftPeriod(n) {
  if(period===0) anchor.setDate(anchor.getDate()+7*n)
  if(period===1) anchor=new Date(anchor.getFullYear(),anchor.getMonth()+n,1)
  if(period===2) anchor=new Date(anchor.getFullYear()+n,0,1)
  render()
}
function moodStats() {
  const y=anchor.getFullYear(),m=anchor.getMonth()
  const start=new Date(y,m,anchor.getDate()-(anchor.getDay()+6)%7,12)
  if(period>0) start.setFullYear(y,period===1?m:0,1)
  const end=new Date(start)
  if(period===0) end.setDate(start.getDate()+7)
  else end.setMonth(start.getMonth()+(period===1?1:12))
  const days=[]
  for(let d=new Date(start);d<end;d.setDate(d.getDate()+1)) days.push(dateKey(d))
  const rows=days.map(d=>data.entries[d]).filter(Boolean)
  const score=e=>e?.[0]?.length?e[0][0]+1:null
  const mean=a=>{const v=a.map(score).filter(Boolean);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null}
  const fmtShort=d=>d.toLocaleDateString('de-DE',{day:'numeric',month:'short'})
  const title=[fmtShort(start)+(start.getFullYear()!==new Date(end-1).getFullYear()?' '+start.getFullYear():'')+' – '+fmtShort(new Date(end-1))+' '+new Date(end-1).getFullYear(),anchor.toLocaleDateString('de-DE',{month:'long',year:'numeric'}),y][period]
  const buckets=period===2?Array.from({length:12},(_,i)=>days.filter(d=>+d.slice(5,7)===i+1)):days.map(d=>[d])
  const chart=buckets.map((keys,i)=>{
    const v=mean(keys.map(d=>data.entries[d]))
    const label=period===2?'JFMAMJJASOND'[i]:period===1?(i%5===0?i+1:''):['Mo','Di','Mi','Do','Fr','Sa','So'][i]
    return '<div title="'+keys[0]+' · '+(v?v.toFixed(1):'–')+'"><div class="track">'+(v?'<i style="height:'+v*20+'%;background:'+colors[Math.round(v)-1]+'"></i>':'')+'</div><small>'+label+'</small></div>'
  }).join('')
  const calendar=period===2?'': '<h2>Stimmungskalender</h2><div class="calendar">'+['Mo','Di','Mi','Do','Fr','Sa','So'].map(t=>'<small>'+t+'</small>').join('')+
    '<span></span>'.repeat((start.getDay()+6)%7)+days.map(d=>{
      const v=score(data.entries[d])
      return '<button '+(d>today()?'disabled ':'')+'aria-label="'+fmt(d)+' · '+(v?options[0][v-1]:'Keine Stimmung')+'" onclick="openDay(&quot;'+d+'&quot;)" '+(v?'style="background:'+colors[v-1]+';color:#222"':'')+'>'+Number(d.slice(-2))+'</button>'
    }).join('')+'</div>'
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
  const average=mean(rows), rated=rows.filter(score).length
  return '<div class="themes">'+['Woche','Monat','Jahr'].map((t,i)=>'<button aria-pressed="'+(period===i)+'" onclick="period='+i+';anchor=new Date();render()">'+t+'</button>').join('')+'</div>'+
    '<div class="row"><button aria-label="Zurück" onclick="shiftPeriod(-1)">'+icon(3)+'</button><strong>'+title+'</strong><button aria-label="Vor" '+(dateKey(end)>today()?'disabled':'')+' onclick="shiftPeriod(1)">'+icon(2)+'</button></div>'+
    '<h2>'+(average?'Ø '+average.toFixed(1).replace('.',',')+' von 5 · '+rated+(rated===1?' Tag':' Tage'):'Noch keine Stimmung erfasst')+'</h2>'+
    '<div class="trend">'+chart+'</div><small>'+(period===2?'Monatsmittelwerte':'Tageswerte')+' · 1 sehr schlecht bis 5 sehr gut</small>'+calendar+
    '<h2>Häufigste Gefühle</h2>'+rank(0)+'<h2>Aktivitäten an guten Tagen</h2><p class="sub">Anteil mit „Gut“ oder „Sehr gut“ an allen bewerteten Tagen mit dieser Aktivität.</p>'+rank(1)
}
function stats() {
  return '<h1>Verlauf</h1><select aria-label="Auswertung wählen" onchange="analysisTab=+this.value;render()"><option value="0">Stimmung</option><option value="1" '+(analysisTab?'selected':'')+'>Ernährung und Verdauung</option></select>'+(analysisTab?foodStats():moodStats())
}
