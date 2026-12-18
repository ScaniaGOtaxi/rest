import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import app from './worker.mjs'
let db=new DatabaseSync(':memory:')
db.exec(readFileSync('schema.sql','utf8'))
const env={SETUP_HASH:createHash('sha256').update('test').digest('hex'),DB:{batch:arr=>arr.map(x=>x.run()),prepare:q=>{
 const stmt=db.prepare(q)
 function bind(...args){return {bind,first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)}}
 return bind()
}}}
const origin='https://rest.qfsv.workers.dev',password='test-password'
let cookie='',header=''
async function call(action,data={},status=200){
 const r=await app.fetch(new Request(origin+'/api/'+action,{method:'POST',headers:{Origin:origin,Cookie:cookie,'X-QFSR':'1'},body:JSON.stringify(data)}),env)
 assert.equal(r.status,status,action+' '+r.status)
 header=r.headers.get('Set-Cookie')
 if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0]
 if(status===200)return r.json()
}
assert.ok((await call('status')).setup)
await call('logo',{},401)
await call('setup',{code:'test',name:'A',password})
await call('setup',{code:'test',name:'B',password},409)
const root=cookie
for(let role of ['Admin','User'])await call('create',{actor:1,role,name:role,password})
await call('save',{questionOrder:(await call('status')).config.groups[0].questions,actor:1,machine:'T',driver:'Test',group:'0',answers:Array(9).fill('Fel'),version:0,note:'test',day:'2026-01-01',sender:'A'})
await call('login',{name:'User',password})
await call('logo',{actor:3},403)
assert.equal((await call('status')).cards.length,0)
await call('role',{actor:3,id:2,role:'Superadmin'},403)
await call('create',{actor:3,name:'B',password,role:'Superadmin'},403)
await call('login',{name:'Admin',password})
await call('logo',{actor:2},403)
assert.equal((await call('status')).cards.length,1)
let admin=cookie;cookie=root
await call('role',{actor:1,id:2,role:'User'})
cookie=admin
assert.equal((await call('status')).me,undefined)
console.log('OK')
cookie=root
const next='replacement-password'
await call('password',{actor:2,current:password,next},403)
await call('password',{actor:1,current:'incorrect',next},422)
await call('password',{actor:1,current:password,next})
cookie=root
assert.equal((await call('status')).me,undefined)
await call('login',{name:'A',password},401)
await call('login',{name:'A',password:next})
assert.equal((await call('status')).me.role,'Superadmin')
console.log('Password OK')
await call('logo',{actor:1,logo:'data:image/svg+xml;base64,YQ=='},400)
const logo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
await call('logo',{actor:1,logo})
const page=await (await app.fetch(new Request(origin),env)).text()
assert.ok(page.includes(logo)&&!page.includes('indexedDB')&&!page.includes('id="choose"'))
console.log('Logo OK')
const state=await call('status')
assert.equal(state.config.groups.length,2)
assert.equal(state.cards[0].failed,true)
const config=state.config
config.drivers=['Testförare']
config.vehicles.push({id:'1',group:'0',name:'Testfordon'})
await call('config',{actor:1,version:0,config})
await call('config',{actor:1,version:0,config},412)
await call('photo',{actor:1,id:'1',image:logo})
assert.equal((await call('image',{actor:1,id:'1'})).image,logo)
await call('fix',{actor:1,id:1,status:'Åtgärdat',note:'Test'})
assert.equal((await call('status')).actions[0].status,'Åtgärdat')
await call('role',{actor:1,id:2,role:'Admin'})
await call('login',{name:'Admin',password})
await call('config',{actor:2,version:1,config:{...config,order:[...config.order].reverse()}},403)
await call('config',{actor:2,version:1,config:{...config,vehicles:[]}})
assert.equal((await call('image',{actor:2,id:'1'})).image,'')
await call('login',{name:'User',password})
for(const action of ['config','fix','photo'])await call(action,{actor:3},403)
assert.equal((await call('status')).actions.length,0)
console.log('Administration OK')
await call('logout')
const guest=await call('guestStart')
assert.deepEqual(Object.keys(guest).sort(),['drivers','groups','schedule','ticket','vehicles','version'])
for(const action of ['config','save','photo','image','role','fix','password','logo'])await call(action,{},401)
const guestCard={...guest,questionOrder:guest.groups[0].questions,day:'2026-01-01',group:'0',machine:'T',driver:'Förare',note:'',answers:[...Array(5).fill('OK'),null,null,null,null],sender:'A',actor:1}
await call('guestSend',{...guestCard,answers:[]},400)
assert.deepEqual(await call('guestSend',guestCard),{ok:true})
await call('guestSend',guestCard,410)
assert.deepEqual(await call('status'),{setup:false})
await call('login',{name:'Admin',password})
const latest=(await call('status')).cards[0]
assert.equal(latest.sender,'Gäst (ej inloggad)')
assert.equal(latest.driver,'Förare')
console.log('Guest OK')
const items={'Rapporter':['sheet'],'Uppföljning':['cards','faults'],'Fordonsinställningar':['fleet','groups','questions'],'Administration':['drivers','admins']}
const desktop={groups:Object.keys(items),items,hidden:[]}
const mobile=structuredClone(desktop)
mobile.groups.reverse()
mobile.hidden.push('faults')
const layout={desktop,mobile}
const prefs=(await call('status')).config
await call('config',{actor:2,config:{...prefs,layout},version:2},403)
await call('login',{name:'A',password:next})
await call('config',{actor:1,config:{...prefs,layout:{desktop}},version:2},400)
await call('config',{actor:1,config:{...prefs,layout},version:2})
assert.deepEqual((await call('status')).config.layout,layout)
console.log('Menu OK')
const before=await call('status')
const updated=structuredClone(before.config)
updated.vehicles=[{name:'T',id:'truck',group:'0'},{name:'L',id:'lift',group:'1'}]
updated.schedule=[{date:'2025-01-29',note:'Intern notering'}]
for(const device of Object.values(updated.layout))device.items['Uppföljning'].push('hours','meter')
await call('config',{actor:1,version:before.version,config:updated})
const reading={actor:1,version:before.version+1,id:'truck',day:'2025-01-31',hours:12.5,note:''}
await call('reading',reading)
await call('reading',{...reading,id:'lift'},400)
await call('reading',{...reading,hours:-2},400)
assert.equal((await call('status')).cards[0].meterOnly,true)
await call('login',{name:'User',password})
await call('reading',{...reading,actor:3},403)
await call('logout')
const fresh=await call('guestStart')
assert.deepEqual(fresh.schedule,[{date:'2025-01-29'}])
assert.equal(fresh.groups[0].hours,true)
assert.equal(fresh.groups[1].hours,false)
const report={...guestCard,ticket:fresh.ticket,version:fresh.version,day:'2025-01-29'}
await call('guestSend',report,400)
await call('guestSend',{...report,hours:0})
const later=await call('guestStart')
await call('guestSend',{...report,ticket:later.ticket,day:'2025-01-30'})
console.log('Hours OK')
assert.equal(fresh.groups[0].blocks.length,2)
assert.equal(fresh.groups[0].blocks[0].questions.length,4)
assert.equal(fresh.groups[0].blocks[1].questions[0],'Fordonets status')
await call('login',{name:'A',password:next})
const original=await call('status')
const edited=structuredClone(original.config)
const truck=edited.groups[0]
assert.equal(truck.sections.length,7)
assert.equal(truck.sections[0].questions.length,8)
assert.equal(truck.sections[0].questions[0].visible,false)
const daily=truck.sections[0].questions
;[daily[2],daily[4]]=[daily[4],daily[2]]
;[truck.questions[0],truck.questions[1]]=[truck.questions[1],truck.questions[0]]
await call('config',{actor:1,version:original.version,config:edited})
const changed=await call('status')
assert.equal(changed.config.groups[0].questions[0],daily[2].text)
assert.deepEqual(original.cards,changed.cards)
await call('logout')
const newGuest=await call('guestStart')
const submission={...guestCard,ticket:newGuest.ticket,version:newGuest.version}
await call('guestSend',submission,412)
submission.questionOrder=truck.questions
await call('guestSend',{...submission,answers:[...Array(5).fill('OK'),'Fel',null,null,null],note:'Test'},400)
await call('guestSend',{...submission,answers:['Fel','OK','OK','OK','Fel',null,null,null,null],note:'',details:{0:'Första felet',4:'Andra felet'}})
console.log('Sections OK')
await call('login',{name:'A',password:next})
const beforeFleet=await call('status')
assert.ok(beforeFleet.cards.some(c=>c.body.includes(truck.questions[0]+' · Första felet')&&c.body.includes(truck.questions[4]+' · Andra felet')))
const fleetConfig=structuredClone(beforeFleet.config)
fleetConfig.drivers=['Test A','Test B']
fleetConfig.hiddenDrivers=['Test B']
fleetConfig.vehicles.push({id:'extra',name:'TR-789',group:'0',unit:'none',status:'hidden',picture:'linde'})
await call('config',{actor:1,config:fleetConfig,version:beforeFleet.version})
const afterFleet=await call('status')
assert.deepEqual(afterFleet.config.hiddenDrivers,['Test B'])
assert.deepEqual(afterFleet.cards,beforeFleet.cards)
await call('reading',{actor:1,id:'extra',version:afterFleet.version,day:'2025-01-31',hours:42,note:''},400)
await call('config',{actor:1,config:{...fleetConfig,hiddenDrivers:['Unknown']},version:afterFleet.version},400)
await call('config',{actor:1,config:{...fleetConfig,vehicles:[{...fleetConfig.vehicles.at(-1),status:'unknown'}]},version:afterFleet.version},400)
console.log('Fleet and drivers OK')
db.exec(readFileSync('scripts/add-fordon.sql','utf8'))
db.exec(readFileSync('scripts/add-fordon.sql','utf8'))
const kmState=await call('status')
assert.equal(kmState.version,afterFleet.version+1)
const road=kmState.config.groups.at(-1)
assert.equal(road.meterUnit,'km')
kmState.config.vehicles.push({id:'car',group:road.id,name:'ABC123',unit:'group'})
const kmSave=await call('config',{actor:1,version:kmState.version,config:kmState.config})
await call('reading',{actor:1,id:'car',version:kmSave.version,day:'2025-01-31',hours:222,note:''})
assert.match((await call('status')).cards.find(c=>c.vehicleId==='car').body,/222 km/)
await call('logout')
const kmGuest=await call('guestStart')
assert.equal(kmGuest.groups.at(-1).meterUnit,'km')
await call('guestSend',{...guestCard,ticket:kmGuest.ticket,version:kmGuest.version,group:road.id,machine:'ABC123',hours:245,questionOrder:road.questions,answers:road.questions.map(()=>'OK')})
await call('login',{name:'A',password:next})
const kmReport=(await call('status')).cards.find(c=>c.hours===245)
assert.equal(kmReport.meterUnit,'km')
assert.match(kmReport.body,/245 km/)
console.log('Kilometer OK')
const overrides=await call('status')
const car=overrides.config.vehicles.find(v=>v.id==='car')
car.unit='h'
const savedH=await call('config',{actor:1,version:overrides.version,config:overrides.config})
await call('reading',{actor:1,id:'car',version:savedH.version,day:'2025-02-01',hours:44,note:''})
assert.match((await call('status')).cards.find(c=>c.hours===44).body,/44 h/)
await call('logout')
const mixed=await call('guestStart')
assert.deepEqual(mixed.drivers,['Test A'])
assert.equal(mixed.groups.at(-1).mixedUnits,true)
assert(mixed.vehicles.some(v=>v.id==='car'))
assert(!mixed.vehicles.some(v=>v.id==='extra'))
await call('guestImage',{ticket:mixed.ticket,id:'extra'},404)
await call('guestImage',{ticket:mixed.ticket,id:'car'})
const manual={...guestCard,ticket:mixed.ticket,version:mixed.version,group:road.id,machine:'ABC123',hours:45,questionOrder:road.questions,answers:road.questions.map(()=>'OK')}
await call('guestSend',{...manual,meterUnit:'km'},406)
await call('guestSend',{...manual,meterUnit:'h'})
await call('guestImage',{ticket:mixed.ticket,id:'car'},410)
console.log('Mixed units OK')
db.exec(readFileSync('scripts/fordon-questions.sql','utf8'))
const carStart=await call('guestStart')
const form=carStart.groups.at(-1)
assert.deepEqual(form.blocks.map(b=>b.type),['alcohol','vehicleStatus','service'])
const checkedCar={...manual,version:carStart.version,ticket:carStart.ticket,questionOrder:form.questions,hours:null,answers:['Annat','Fel',null,'Fel',null,null,'Inspektion']}
await call('guestSend',checkedCar,400)
await call('guestSend',{...checkedCar,details:{0:'Test',3:'Blinkers',6:'Inspektion klar'}})
await call('login',{name:'A',password:next})
const roadReport=(await call('status')).cards.find(c=>c.body.includes('Inspektion klar'))
assert.equal(roadReport.failed,true)
assert.match(roadReport.body,/Blinkers höger/)
console.log('Road form OK')
await call('save',{...checkedCar,actor:1,sender:'A',answers:['OK','OK',null,null,null,null,'Nej']})
const normal=(await call('status')).cards[0]
assert.equal(normal.failed,false)
assert.equal(normal.note,'')
const info=await app.fetch(new Request(origin+'/info.html'),env)
assert.equal(info.status,200)
assert.match(await info.text(),/href="\/app-qr.png" download="QFSR-QR.png"/)
const qrFile=await app.fetch(new Request(origin+'/app-qr.png'),env)
assert.equal(qrFile.headers.get('Content-Type'),'image/png')
assert.deepEqual(Buffer.from(await qrFile.arrayBuffer()),readFileSync('QFSR-QR.png'))
console.log('Info and QR OK')
const manifest=await (await app.fetch(new Request(origin+'/manifest.webmanifest'),env)).json()
assert.equal(manifest.display,'standalone')
assert.deepEqual(manifest.icons.map(i=>i.sizes),['192x192','512x512'])
for(const size of [180,192,512]){
 const icon=await app.fetch(new Request(origin+'/icon-'+size+'.png'),env)
 assert.equal(icon.headers.get('Content-Type'),'image/png')
 const png=Buffer.from(await icon.arrayBuffer())
 assert.equal(png.readUInt32BE(16),size)
 assert.equal(png.readUInt32BE(20),size)
}
const sw=await app.fetch(new Request(origin+'/sw.js'),env)
assert.match(sw.headers.get('Content-Type'),/javascript/)
assert.equal(await sw.text(),readFileSync('sw.js','utf8'))
console.log('PWA OK')

db.exec('DELETE FROM limits') // Isolera inloggningstestet i minnesdatabasen.
for(const remember of [false,true]){
 const before=Date.now()
 await call('login',{name:'Admin',password,remember})
 const seconds=remember?2592000:28800
 assert.ok(header.endsWith('Max-Age='+seconds))
 const token=createHash('sha256').update(cookie.split('=')[1]).digest('hex')
 const expiry=db.prepare('SELECT expires FROM sessions WHERE token=?').get(token).expires
 assert.ok(expiry>=before+seconds*1000&&expiry<=Date.now()+seconds*1000)
}
await call('password',{actor:2,current:password,next:'other-password'})
assert.ok(header.endsWith('Max-Age=0'))
console.log('Session duration and admin password OK')
