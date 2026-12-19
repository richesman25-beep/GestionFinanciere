import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createServer } from 'node:https';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const server=createServer({key:await readFile('/tmp/finance-key.pem'),cert:await readFile('/tmp/finance-cert.pem')},async(req,res)=>{
 const p=new URL(req.url,'https://localhost').pathname;const file=p==='/'?'index.html':p.slice(1);
 if(!['index.html','manifest.webmanifest','icon.svg','sw.js'].includes(file)){res.writeHead(404);return res.end()}
 const mime={'index.html':'text/html','manifest.webmanifest':'application/manifest+json','icon.svg':'image/svg+xml','sw.js':'application/javascript'};
 try{res.writeHead(200,{'content-type':mime[file]});res.end(await readFile(join('www',file)))}catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(8443,'127.0.0.1',r));
const browser=await chromium.launch({args:['--ignore-certificate-errors']});
try {
 const ctx=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
 await ctx.route('https://www.gstatic.com/**',r=>r.abort());
 const page=await ctx.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('https://127.0.0.1:8443/');
 await page.getByRole('heading',{name:'Tableau de bord'}).waitFor();
 const click=async(a)=>page.locator('[data-act="'+a+'"]').first().click();
 const fill=async(k,v)=>page.locator('[name="'+k+'"]').fill(v);
 const select=async(k,v)=>page.locator('[name="'+k+'"]').selectOption(v);
 const save=async()=>{await page.locator('#submit').click();await page.locator('#modal').waitFor({state:'hidden'})};
 await click('income');await fill('label','Commission surprise');await fill('amount','1000');await save();
 await click('expense');await fill('label','Repas quotidien');await fill('amount','75.50');await save();
 await page.getByText('Repas quotidien',{exact:true}).waitFor();
 assert.match(await page.locator('.hero .amount').innerText(),/924,50/);
 await click('debt');await fill('name','Créancier test');await fill('amount','500');await save();
 await page.locator('[data-tab="Dettes"]').click();await click('pay');await fill('amount','100');await save();
 assert.match(await page.locator('#view').innerText(),/400,00/);
 await page.locator('[data-tab="Plus"]').click();await click('goals');await click('goal');await fill('name','Terrain');await fill('target','2000000');await fill('current','50000');await save();
 await page.getByText('Terrain',{exact:true}).waitFor();
 await page.locator('[data-tab="Accueil"]').click();
 assert.match(await page.locator('.hero .amount').innerText(),/824,50/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'pas de débordement horizontal');
 await page.screenshot({path:'tests/preview.png',fullPage:true});
 await page.evaluate(async()=>{await navigator.serviceWorker.ready});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);
 await page.reload();
 await page.getByRole('heading',{name:'Tableau de bord'}).waitFor();
 assert.match(await page.locator('.hero .amount').innerText(),/824,50/);
 await click('expense');await fill('label','Achat hors connexion');await fill('amount','10');await save();
 await page.reload();await page.getByText('Achat hors connexion',{exact:true}).waitFor();
 assert.match(await page.locator('.hero .amount').innerText(),/814,50/);
 assert.deepEqual(errors,[]);
 console.log('Chromium : revenus, dépenses, dettes, objectifs, mobile, persistance et redémarrage hors ligne OK');
} finally {await browser.close();server.close()}
