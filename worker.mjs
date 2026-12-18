import {icons,serviceWorker} from './pwa.mjs'
import html,{qr} from './page.mjs'
const defaults={"groups": [{"id": "0", "name": "Truck", "questions": ["Däck och hjul", "Gafflar och låsningar", "Lyftstativ och kedjor", "Hydraulik och läckage", "Styrning", "Färd- och parkeringsbroms", "Signalhorn och belysning", "Förarskydd och bälte"]}, {"id": "1", "name": "Telflar", "questions": ["Krok och säkerhetsspärr", "Linor eller kedjor", "Manöverdon och märkning", "Nödstopp", "Lyftbroms", "Gränslägen", "Åkrörelser och bromsar", "Lyftområde och fria vägar"]}], "vehicles": [], "drivers": [], "order": ["cards", "faults", "fleet", "groups", "questions", "sheet", "drivers", "admins", "order", "settings"]}
const sections={'Rapporter':['sheet'],'Uppföljning':['cards','faults'],'Fordonsinställningar':['fleet','groups','questions'],'Administration':['drivers','admins']}
const forkliftSections=[{"id": "daily", "type": "daily", "title": "Daglig tillsyn", "visible": true, "questions": [{"text": "Oljenivå motor, växellåda och läckage", "visible": false}, {"text": "Kylvätskenivå och läckage", "visible": false}, {"text": "Hydraulsystem och läckage", "visible": true}, {"text": "Bränslesystem och läckage", "visible": false}, {"text": "Signalhorn, belysning och instrument", "visible": true}, {"text": "Styrfunktion, bromsar och säkerhetssignal", "visible": true}, {"text": "Däck, lufttryck (okulärt) och hjulskador", "visible": false}, {"text": "Lyft lastare/gafflar till topp", "visible": true}], "enabled": true}, {"id": "weekly", "type": "weekly", "title": "Veckokontroll", "visible": false, "questions": [{"text": "Kontrollera och rengör batteriet", "visible": false}, {"text": "Tvätta maskinen och smörj alla avsedda punkter efter avslutad tvätt", "visible": false}, {"text": "Eventuell bättringsmålning", "visible": false}], "enabled": false}, {"id": "equipment", "type": "equipment", "title": "Extrautrustning", "visible": true, "questions": [], "enabled": true}, {"id": "alcohol", "type": "alcohol", "title": "Alkolås", "visible": false, "questions": [], "enabled": false}, {"id": "vehicleStatus", "type": "vehicleStatus", "title": "Truckstatus", "visible": true, "questions": [{"text": "Lampor höger/vänster", "visible": true}, {"text": "Blinkers höger/vänster", "visible": true}, {"text": "Bromslampor", "visible": true}, {"text": "Reg.skyltsbelysning", "visible": true}], "enabled": true}, {"id": "service", "type": "service", "title": "Service, reparation och inspektion", "visible": false, "questions": [], "enabled": false}, {"id": "meter", "type": "meter", "title": "Mätarställning", "visible": true, "questions": [], "enabled": true}]
const unitOf=g=>g.meterUnit==='km'?'km':'h'
const formatted=(g,value)=>(unitOf(g)==='km'?'Mätarställning: ':'Maskintimmar: ')+value+' '+unitOf(g)
function effectiveUnit(g,v){
 if(['km','h','none'].includes(v?.unit))return v.unit
 return hasHours(g)?unitOf(g):'none'
}
function hasHours(g){return (g.hours??(g.id==='0'||/^truck(ar)?$/i.test(g.name)))&&!g.sections?.some(s=>s.type==='meter'&&!s.visible)}
function activeSections(group){
 return group.sections.filter(s=>s.enabled&&s.visible&&s.type!=='meter').map(s=>({title:s.title,type:s.type,questions:[...(s.type==='vehicleStatus'?['Fordonets status']:group.roadForm&&s.type==='alcohol'?['Status']:group.roadForm&&s.type==='service'?['Rapportera service, reparation eller inspektion']:[]),...s.questions.filter(q=>q.visible).map(q=>q.text)]})).filter(s=>s.questions.length)
}
function configure(source){
 const config=structuredClone(source)
 for(const g of config.groups){
  if(!g.sections){
   const truck=g.id==='0'
   g.sections=truck?structuredClone(forkliftSections):[]
   if(!truck)g.sections.push({id:'daily',type:'daily',title:'Daglig tillsyn',enabled:true,visible:true,questions:g.questions.map(text=>({text,visible:true}))})
  }
  g.questions=activeSections(g).flatMap(s=>s.questions)
 }
 return config
}
function validHours(h){return Number.isFinite(h)&&h>=0&&h<=99999999&&Math.abs(h*100-Math.round(h*100))<0.00001}
function validDay(day){return typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day&&day<=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Stockholm'})}
function validate(c){
 if(c.schedule!==undefined){
  check(Array.isArray(c.schedule)&&c.schedule.length<=120&&c.schedule.every(r=>typeof r.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&Number.isFinite(Date.parse(r.date))&&new Date(r.date).toISOString().slice(0,10)===r.date&&typeof r.note==='string'&&r.note.length<=300))
  check(new Set(c.schedule.map(r=>r.date.slice(0,7))).size===c.schedule.length)
 }
 check(Array.isArray(c.groups)&&c.groups.every(g=>g.hours===undefined||typeof g.hours==='boolean'))
 const name=x=>typeof x==='string'&&x.trim()&&x.length<=100&&!/[\r\n]/.test(x)
 const unique=xs=>Array.isArray(xs)&&xs.every(name)&&new Set(xs.map(x=>x.trim().toLowerCase())).size===xs.length
 check(c&&Array.isArray(c.groups)&&c.groups.length&&Array.isArray(c.vehicles)&&unique(c.drivers))
 for(const list of [c.groups,c.vehicles])check(unique(list.map(x=>x.name))&&unique(list.map(x=>x.id)))
 for(const g of c.groups){
  check([undefined,'km','h'].includes(g.meterUnit))
  check(Array.isArray(g.sections)&&g.sections.length>0&&g.sections.length<=35&&unique(g.sections.map(s=>s.id)))
  for(const s of g.sections){
   check(typeof s.title==='string'&&s.title.trim()&&s.title.length<=200&&!/[\r\n]/.test(s.title)&&typeof s.enabled==='boolean'&&typeof s.visible==='boolean'&&Array.isArray(s.questions)&&s.questions.length<=80)
   check(s.questions.every(q=>typeof q.text==='string'&&q.text.trim()&&q.text.length<=500&&!/[\r\n]/.test(q.text)&&typeof q.visible==='boolean'))
  }
  const questions=activeSections(g).flatMap(s=>s.questions)
  check(questions.length>0&&questions.length<=200&&JSON.stringify(questions)===JSON.stringify(g.questions))
 }
 if(c.hiddenDrivers!==undefined)check(unique(c.hiddenDrivers)&&c.hiddenDrivers.every(n=>c.drivers.includes(n)))
 for(const v of c.vehicles)check([undefined,'active','hidden','handed-over'].includes(v.status)&&[undefined,'group','none','km','h'].includes(v.unit)&&(v.picture===undefined||typeof v.picture==='string'&&/^[a-z0-9]{0,40}$/.test(v.picture))&&(v.model===undefined||typeof v.model==="string"&&v.model.length<=100)&&c.groups.some(g=>g.id===v.group))
 if(c.layout!==undefined){
  const exact=(list,base)=>unique(list)&&list.length===base.length&&base.every(x=>list.includes(x))
  check(c.layout&&exact(Object.keys(c.layout),['desktop','mobile']))
  for(const v of Object.values(c.layout)){
   check(v&&exact(v.groups,Object.keys(sections))&&v.items&&unique(v.hidden)&&v.hidden.every(k=>[...Object.values(sections).flat(),'hours','meter'].includes(k)))
   for(const [title,keys] of Object.entries(sections))check(exact(v.items[title],keys)||(title==='Uppföljning'&&exact(v.items[title],[...keys,'hours','meter'])))
  }
 }
 check(unique(c.order)&&c.order.length===defaults.order.length&&defaults.order.every(k=>c.order.includes(k)))
}
const enc=new TextEncoder()
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))
async function hash(password,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),hash:'SHA-256',iterations:100000},key,256))
}
const check=(ok,status=400)=>{if(!ok)throw new Response(null,{status})}
const json=(value,cookie,maxAge=0)=>Response.json(value,{headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':'__Host-qfsr='+cookie+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+maxAge}:{})}})
function makeCard(d,config,version,author){
  check(/^\d{4}-\d\d-\d\d$/.test(d.day)&&new Date(d.day).toISOString().slice(0,10)===d.day)
  const group=config.groups.find(g=>g.id===d.group)
  check(group&&d.version===version,412)
  check([d.machine,d.driver].every(x=>typeof x==='string'&&x.trim()&&x.length<=100&&!/[\r\n]/.test(x)))
  check(typeof d.note==='string'&&d.note.length<=3000&&Array.isArray(d.answers)&&d.answers.length===group.questions.length)
  const blocks=activeSections(group)
  let index=0
  const lines=[]
  const road=group.roadForm===true
  const faultKeys=[]
  let alcoholFault=false
  const notes=[]
  function detail(i,required){
   const text=d.details?.[i]??''
   check(typeof text==='string'&&text.length<=1100&&(!required||text.trim()))
   if(text.trim())notes.push(text.trim())
   return text.trim()?' · '+text.trim():''
  }
  for(const b of blocks){
   const status=d.answers[index]
   lines.push(b.title)
   for(const [j,text] of b.questions.entries()){
    const answer=d.answers[index++]
    if(road&&b.type==='alcohol'){
     check(['OK','Service','Ej monterad','Annat'].includes(answer))
     const fault=['Service','Annat'].includes(answer)
     if(fault){alcoholFault=true;faultKeys.push(text)}
     lines.push((fault?'Fel – ':'')+'Alkolås: '+answer+detail(index-1,fault))
     continue
    }
    if(road&&b.type==='service'){
     check(['Nej','Service','Inspektion','Reparation'].includes(answer))
     if(answer!=='Nej')lines.push(answer+detail(index-1,true))
     else lines.push('Inget arbete rapporterat')
     continue
    }
    if(b.type==='vehicleStatus'&&j>0){
     if(answer===null)continue
     check(status==='Fel')
    }
    check(answer==='OK'||answer==='Fel')
    if(road&&answer==='Fel')faultKeys.push(text)
    const needsComment=answer==='Fel'&&!(b.type==='vehicleStatus'&&j===0&&d.answers.slice(index,index+b.questions.length-1).includes('Fel'))
    lines.push(answer+' – '+text+(answer==='Fel'?detail(index-1,road?needsComment:!!d.details&&!d.note.trim()):''))
   }
  }
  const failed=d.answers.includes('Fel')||alcoholFault
  const generalNote=d.note
  if(road||notes.length){
   d.note=[...notes,d.note.trim()].filter(Boolean).join('\n')
   check(d.note.length<=12000)
  }
  check(!failed||d.note.trim())
  const vehicle=config.vehicles.find(v=>v.name.toLowerCase()===d.machine.trim().toLowerCase())
  if(d.objectId)check(vehicle&&vehicle.id===d.objectId,412)
  check(!vehicle||vehicle.group===group.id&&(!vehicle.status||vehicle.status==='active'))
  const hours=d.hours??null
  const meterUnit=effectiveUnit(group,vehicle)
  if(hours!==null&&d.meterUnit!==undefined)check(d.meterUnit===meterUnit,406)
  if(meterUnit!=='none'&&config.schedule?.some(x=>meterUnit==='h'?x.date===d.day:x.date.slice(0,7)===d.day.slice(0,7)&&x.date<=d.day))check(hours!==null)
  check(hours===null||(meterUnit!=='none'&&validHours(hours)&&validDay(d.day)))
  d.title=[d.day,group.name,d.machine,failed?'Fel rapporterat i kortet':'Inga fel markerade'].join(' · ')
  check(JSON.stringify(d.questionOrder)===JSON.stringify(group.questions),412)
  d.body=[d.title,'Rapportör: '+d.sender,'Operatör: '+d.driver,'',...lines,'','Kommentar: '+generalNote].join('\n')
  if(hours!==null)d.body+='\n'+formatted({meterUnit},hours)
  return {faultKeys,meterUnit,hours,vehicleId:vehicle?.id??null,machine:d.machine,driver:d.driver,group:group.name,note:d.note,failed,title:d.title,body:d.body+'\nSparad av: '+author,day:d.day,sender:d.sender}
}
async function handle(r,env){
 const url=new URL(r.url),path=url.pathname
 if(path==='/sw.js')return new Response(serviceWorker,{headers:{'Content-Type':'text/javascript;charset=utf-8','Cache-Control':'no-cache'}})
 if(Object.hasOwn(icons,path))return new Response(Uint8Array.from(atob(icons[path]),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/png'}})
 if(path==='/manifest.webmanifest')return Response.json({name:'QFSR Restprodukter',short_name:'QFSR',start_url:'/',display:'standalone',theme_color:'#242c37',background_color:'#ff8c32',id:'/',scope:'/',lang:'sv',icons:[192,512].map(n=>({src:'/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))},{headers:{'Content-Type':'application/manifest+json'}})
 if(path==='/icon.svg'){
  const brand=await env.DB.prepare('SELECT logo FROM branding WHERE id=1').first()
  const img=brand?.logo||html.match(/data:image\/webp;base64,[A-Za-z0-9+/=]+/)[0]
  return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="black"/><image width="512" height="512" href="'+img+'"/></svg>',{headers:{'Content-Type':'image/svg+xml','Content-Security-Policy':"default-src 'none'; img-src data:"}})
 }
 if(path==='/app-qr.png')return new Response(Uint8Array.from(atob(qr),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/png','Cache-Control':'public,max-age=86400'}})
 if(['/', '/info.html', '/kontroll.html','/index.html'].includes(path)){
  const brand=await env.DB.prepare('SELECT logo FROM branding WHERE id=1').first()
  const content=brand?html.replace(/data:image\/webp;base64,[A-Za-z0-9+/=]+/,()=>brand.logo):html
  return new Response(content,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; worker-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}})
 }
 check(path.startsWith('/api/'),404)
 check(r.method==='POST'&&r.headers.get('X-QFSR')==='1'&&r.headers.get('Origin')===url.origin,403)
 const action=path.slice(5),now=Date.now()
 const sql=(q,...args)=>args.length?env.DB.prepare(q).bind(...args):env.DB.prepare(q)
 check(Number(r.headers.get('Content-Length'))<=65536,413)
 const body=await r.text()
 check(body.length<=65536,413)
 const d=JSON.parse(body)
 const token=await digest((r.headers.get('Cookie')||'').match(/(?:^|; *)__Host-qfsr=([a-f0-9]{64})/)?.[1]||'')
 const me=await sql('SELECT id,name,role FROM users u JOIN sessions s ON u.id=s.uid AND u.rev=s.rev WHERE s.token=? AND s.expires>?',token,now).first()
 if(!me&&action==='status')return json({setup:!(await sql('SELECT id FROM users LIMIT 1').first())})
 if(action==='guestStart'||action==='guestSend'||action==='guestImage'){
  check(!me&&await sql('SELECT id FROM users LIMIT 1').first(),403)
  const state=await sql('SELECT content,version FROM preferences WHERE id=1').first()
  const config=configure(state?JSON.parse(state.content):defaults)
  const version=state?.version||0
  if(action==='guestStart'){
   const bucket='guest-rate:'+await digest((r.headers.get('CF-Connecting-IP')||'local')+Math.floor(now/60000))
   const limit=await sql('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n',bucket,now+60000).first()
   check(limit.n<=15,429)
   const ticket=random()
   await env.DB.batch([sql('DELETE FROM limits WHERE expires<?',now),sql('INSERT INTO limits VALUES(?,1,?)','once:'+ticket,now+7200000)])
   const photos=new Set((await sql('SELECT id FROM photos').all()).results.map(p=>p.id))
   const vehicles=config.vehicles.filter(v=>!v.status||v.status==='active').map(v=>({
    id:v.id,group:v.group,model:v.model,name:v.name,picture:v.picture,unit:v.unit,hasPhoto:photos.has(v.id)
   }))
   return json({version,ticket,vehicles,drivers:config.drivers.filter(n=>!config.hiddenDrivers?.includes(n)),schedule:(config.schedule||[]).map(r=>({date:r.date})),groups:config.groups.map(g=>({id:g.id,name:g.name,questions:g.questions,blocks:activeSections(g),roadForm:!!g.roadForm,mixedUnits:config.vehicles.some(v=>v.group===g.id&&(!v.status||v.status==='active')&&effectiveUnit(g,v)!==effectiveUnit(g)),hours:hasHours(g),meterUnit:unitOf(g)}))})
  }
  check(typeof d.ticket==='string'&&/^[a-f0-9]{64}$/.test(d.ticket),400)
  if(action==='guestImage'){
   check(await sql('SELECT 1 FROM limits WHERE bucket=? AND expires>?','once:'+d.ticket,now).first(),410)
   check(config.vehicles.some(v=>v.id===d.id&&(!v.status||v.status==='active')),404)
   const photo=await sql('SELECT image FROM photos WHERE id=?',d.id).first()
   return json({image:photo?.image||''})
  }
  d.sender='Gäst (ej inloggad)'
  const card=makeCard(d,config,version,d.sender)
  const bucket='once:'+d.ticket
  const result=await env.DB.batch([
   sql('INSERT INTO reports(uid,card) SELECT 0,? FROM limits WHERE bucket=? AND expires>?',JSON.stringify(card),bucket,now),
   sql('DELETE FROM limits WHERE bucket=?',bucket)
  ])
  check((result[0].meta?.changes??result[0].changes)===1,410)
  return json({ok:true})
 }
 if(['setup','login','create'].includes(action)){
  const name=d.name?.trim()
  check(name&&name.length<=60&&!/[\r\n]/.test(name)&&typeof d.password==='string'&&d.password.length>=10&&d.password.length<=256)
  if(action==='create')check(me?.role==='Superadmin'&&me.id===d.actor,403)
  else{
   const bucket=await digest((r.headers.get('CF-Connecting-IP')||'local')+Math.floor(now/60000))
   const limit=await sql('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n',bucket,now+60000).first()
   check(limit.n<=15,429)
   await env.DB.batch([sql('DELETE FROM limits WHERE expires<?',now),sql('DELETE FROM sessions WHERE expires<?',now)])
  }
  let u
  if(action==='login'){
   u=await sql('SELECT * FROM users WHERE name=?',name).first()
   const actual=await hash(d.password,u?.salt||random())
   check(u&&await digest(actual)===await digest(u.hash),401)
  }else{
   if(action==='setup')check(env.SETUP_HASH&&await digest(d.code||'')===env.SETUP_HASH,403)
   const role=action==='setup'?'Superadmin':d.role
   check(['User','Admin','Superadmin'].includes(role))
   const salt=random(),h=await hash(d.password,salt)
   u=await sql('INSERT OR IGNORE INTO users(name,salt,hash,role) SELECT ?,?,?,? WHERE ? OR NOT EXISTS(SELECT 1 FROM users) RETURNING id,rev',name,salt,h,role,action==='setup'?0:1).first()
   check(u,409)
  }
  if(action!=='create'){
   const raw=random()
   const seconds=d.remember===true?30*24*3600:8*3600
   await sql('INSERT INTO sessions VALUES(?,?,?,?)',await digest(raw),u.id,u.rev,now+seconds*1000).run()
   return json({ok:true},raw,seconds)
  }
 }
 if(action==='logout'){await sql('DELETE FROM sessions WHERE token=?',token).run();return json({},'out')}
 check(me,401)
 check(action==='status'||me.id===d.actor,403)
 if(action==='logo'){
  check(me.role==='Superadmin',403)
  check(typeof d.logo==='string'&&d.logo.length<63000&&/^data:image\/(webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(d.logo))
  const bytes=atob(d.logo.split(',')[1])
  check(d.logo.startsWith('data:image/webp;')?bytes.startsWith('RIFF')&&bytes.slice(8,12)==='WEBP':bytes.startsWith('\x89PNG\r\n\x1a\n'))
  await sql('INSERT OR REPLACE INTO branding(id,logo) VALUES(1,?)',d.logo).run()
  return json({ok:true})
 }
 if(action==='password'){
  check(typeof d.current==='string'&&d.current.length<=256&&typeof d.next==='string'&&d.next.length>=10&&d.next.length<=256&&d.current!==d.next)
  const bucket='password:'+me.id+':'+Math.floor(now/60000)
  const limit=await sql('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n',bucket,now+60000).first()
  check(limit.n<=6,429)
  const u=await sql('SELECT salt,hash,users.rev FROM users JOIN sessions ON users.id=sessions.uid AND users.rev=sessions.rev WHERE token=? AND users.id=?',token,me.id).first()
  check(u,401)
  check(await digest(await hash(d.current,u.salt))===await digest(u.hash),422)
  const salt=random(),h=await hash(d.next,salt)
  const result=await sql('UPDATE users SET salt=?,hash=?,rev=rev+1 WHERE id=? AND rev=? AND EXISTS(SELECT 1 FROM sessions WHERE token=? AND expires>?) RETURNING id',salt,h,me.id,u.rev,token,Date.now()).first()
  check(result,401)
  return json({ok:true},'out')
 }
 const state=await sql('SELECT content,version FROM preferences WHERE id=1').first()
 const config=configure(state?JSON.parse(state.content):defaults)
 const version=state?.version||0
 const privileged=me.role!=='User'
 if(action==='config'){
  check(privileged,403)
  check(d.config?.groups?.every(g=>Array.isArray(g.sections)),412)
  validate(d.config)
  check(me.role==='Superadmin'||(JSON.stringify(config.order)===JSON.stringify(d.config.order)&&JSON.stringify(config.layout)===JSON.stringify(d.config.layout)),403)
  check(d.version===version,412)
  const changed=await sql('INSERT INTO preferences(id,content,version) VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET content=excluded.content,version=version+1 WHERE version=? RETURNING version',JSON.stringify(d.config),version).first()
  check(changed,412)
  return json({version:changed.version})
 }
 if(action==='photo'){
  check(privileged,403)
  check(config.vehicles.some(v=>v.id===d.id))
  if(d.image==='')await sql('DELETE FROM photos WHERE id=?',d.id).run()
  else{
   check(typeof d.image==='string'&&/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(d.image))
   await sql('INSERT OR REPLACE INTO photos VALUES(?,?)',d.id,d.image).run()
  }
  return json({ok:true})
 }
 if(action==='image'){
  const img=await sql('SELECT image FROM photos WHERE id=?',d.id).first()
  return json({image:img?.image||''})
 }
 if(action==='fix'){
  check(privileged,403)
  check(Number.isInteger(d.id)&&['Öppet','Pågår','Åtgärdat'].includes(d.status)&&typeof d.note==='string'&&d.note.trim()&&d.note.length<=1500)
  const row=await sql('SELECT card FROM reports WHERE id=?',d.id).first()
  check(row&&/^Fel – /m.test(JSON.parse(row.card).body))
  await sql('INSERT INTO actions(report,status,note,author) VALUES(?,?,?,?)',d.id,d.status,d.note.trim(),me.name).run()
  return json({ok:true})
 }
 if(action==='reading'){
  check(privileged,403)
  const v=config.vehicles.find(v=>v.id===d.id)
  check(v&&version===d.version,412)
  const g=config.groups.find(g=>g.id===v.group)
  check((!v.status||v.status==='active')&&g&&effectiveUnit(g,v)!=='none'&&validHours(d.hours)&&validDay(d.day)&&typeof d.note==='string'&&d.note.length<=1500)
  const title=[d.day,g.name,v.name,'Mätarrapport'].join(' · ')
  const card={meterOnly:true,meterUnit:effectiveUnit(g,v),vehicleId:v.id,machine:v.name,group:g.name,day:d.day,hours:d.hours,sender:me.name,title,note:d.note,body:[title,formatted({meterUnit:effectiveUnit(g,v)},d.hours),d.note,'Sparad av: '+me.name].join('\n')}
  await sql('INSERT INTO reports(uid,card) VALUES(?,?)',me.id,JSON.stringify(card)).run()
  return json({ok:true})
 }
 if(action==='role'){
  check(me.role==='Superadmin'&&d.id!==me.id&&Number.isInteger(d.id),403)
  check(['User','Admin','Superadmin'].includes(d.role))
  await sql('UPDATE users SET role=?,rev=rev+1 WHERE id=?',d.role,d.id).run()
 }else if(action==='save'){
  check(me.role!=='User'||me.name===d.sender,403)
  check(await sql('SELECT id FROM users WHERE name=?',d.sender).first())
  const card=makeCard(d,config,version,me.name)
  await sql('INSERT INTO reports(uid,card) VALUES(?,?)',me.id,JSON.stringify(card)).run()
 }else check(['status','role','create'].includes(action),404)
 const own=me.role==='User'
 const users=own?[me]:(await sql('SELECT id,name,role FROM users ORDER BY name').all()).results
 const rows=await (own?sql('SELECT id,card FROM reports WHERE uid=? ORDER BY id DESC',me.id):sql('SELECT id,card FROM reports ORDER BY id DESC')).all()
 const actions=(await sql('SELECT a.* FROM actions a JOIN reports r ON a.report=r.id WHERE r.uid=? OR ? ORDER BY a.id DESC',me.id,own?0:1).all()).results
 const photos=(await sql('SELECT id FROM photos').all()).results.map(r=>r.id)
 if(!privileged){
  config.drivers=config.drivers.filter(n=>!config.hiddenDrivers?.includes(n))
  delete config.hiddenDrivers
  config.vehicles=config.vehicles.filter(v=>!v.status||v.status==='active')
 }
 return json({me,users,config,version,actions,photos,cards:rows.results.map(row=>({...JSON.parse(row.card),id:row.id}))})
}
export default {async fetch(r,env){
 try{return await handle(r,env)}catch(e){if(e instanceof Response)return e;return new Response(null,{status:e instanceof SyntaxError||e instanceof RangeError?400:500})}
}}

