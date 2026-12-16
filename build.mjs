import {readFileSync,writeFileSync} from 'node:fs'
writeFileSync('page.mjs','export default '+JSON.stringify(readFileSync('app.html','utf8'))+'\n')
