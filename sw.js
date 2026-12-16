// Keep control cards, account data and submissions online only.
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.mode!=='navigate'||request.method!=='GET')return
 event.respondWith(fetch(request).catch(()=>new Response(
  '<!doctype html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QFSR</title><body style="font:18px system-ui;margin:2rem;color:#242c37"><h1>QFSR Restprodukter</h1><p>Internetanslutning saknas. Anslut till nätet för att öppna kontrollkortet.</p><a href="/">Försök igen</a></body></html>',
  {headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}}
 )))
})
