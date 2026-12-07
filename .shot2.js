const http=require('http'),fs=require('fs'),path=require('path'),puppeteer=require('puppeteer');
const root='/downloads/supermarket';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end('nf');return;}res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(d);});});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
server.listen(8125, async ()=>{
  let b;
  try{
    b=await puppeteer.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await b.newPage();
    const errs=[];
    page.on('pageerror',e=>errs.push('PAGEERR: '+e.message));
    page.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE: '+m.text().slice(0,160));});
    await page.setViewport({width:1280,height:900,deviceScaleFactor:1});
    await page.goto('http://localhost:8125/',{waitUntil:'networkidle2'});
    await sleep(1000);
    await page.screenshot({path:'/downloads/shots/v2-login.png'});
    await page.type('#loginForm input[name=email]','admin@demo');
    await page.type('#loginForm input[name=password]','admin123');
    await page.click('#loginBtn');
    await sleep(2500);
    console.log('after login url=',page.url());
    await page.screenshot({path:'/downloads/shots/v2-admin-dashboard.png'});
    // POS
    await page.evaluate(()=>document.querySelector('[data-tab="pos"]').click());
    await sleep(700);
    await page.evaluate(()=>document.querySelectorAll('[data-pos]')[0].click());
    await sleep(500);
    await page.evaluate(()=>{const t=[...document.querySelectorAll('[data-pos]')].find(x=>x.textContent.includes('لبن'));if(t)t.click();});
    await sleep(700);
    await page.screenshot({path:'/downloads/shots/v2-pos-qty.png'});
    await page.evaluate(()=>document.querySelector('#qtyAdd').click());
    await sleep(600);
    await page.screenshot({path:'/downloads/shots/v2-pos.png'});
    // products
    await page.evaluate(()=>document.querySelector('[data-tab="products"]').click());
    await sleep(700);
    await page.screenshot({path:'/downloads/shots/v2-products.png'});
    // returns
    await page.evaluate(()=>document.querySelector('[data-tab="returns"]').click());
    await sleep(700);
    await page.screenshot({path:'/downloads/shots/v2-returns.png'});
    // users
    await page.evaluate(()=>document.querySelector('[data-tab="users"]').click());
    await sleep(900);
    await page.screenshot({path:'/downloads/shots/v2-users.png'});
    console.log('ERRORS:', errs.length?errs.join(' | '):'none');
  }catch(e){console.log('ERR '+e.message);}
  finally{ if(b) await b.close(); server.close(); }
});
