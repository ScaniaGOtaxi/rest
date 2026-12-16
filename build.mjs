import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const pictures=Object.fromEntries(readdirSync('models').filter(n=>n.endsWith('.webp')).sort().map(n=>[n.slice(0,-5),'data:image/webp;base64,'+readFileSync('models/'+n).toString('base64')]))
const html=readFileSync('app.html','utf8').replace('<!--GUIDE-->',()=>readFileSync('info.html','utf8')).replace('/*MODELS*/{}',()=>JSON.stringify(pictures))
writeFileSync('page.mjs','export const qr='+JSON.stringify(readFileSync('QFSR-QR.png').toString('base64'))+'\nexport default '+JSON.stringify(html)+'\n')
const icons=Object.fromEntries([180,192,512].map(n=>['/icon-'+n+'.png',readFileSync('icon-'+n+'.png').toString('base64')]))
writeFileSync('pwa.mjs','export const icons='+JSON.stringify(icons)+'\nexport const serviceWorker='+JSON.stringify(readFileSync('sw.js','utf8'))+'\n')
