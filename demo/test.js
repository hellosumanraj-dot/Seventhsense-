// Server chalu karke: ADMIN_PASSWORD=... node --test test.js
const test=require('node:test'),assert=require('assert');
const U=process.env.URL||'http://localhost:8787';
const post=(p,b,h={})=>fetch(U+p,{method:'POST',headers:{'Content-Type':'application/json',...h},body:JSON.stringify(b)});
test('admin bina login band',async()=>assert.equal((await fetch(U+'/api/admin/data')).status,401));
test('login, price badlo, site par dikhe, wapas karo',async()=>{
 const r=await post('/api/login',{user:'admin',pass:process.env.ADMIN_PASSWORD});assert.equal(r.status,200);
 const h={cookie:r.headers.get('set-cookie').split(';')[0]};
 const x=(await(await fetch(U+'/api/admin/data',{headers:h})).json()).menu[0];
 const set=(price,off)=>post('/api/admin/menu',{n:x.n,price,off},h);
 await set(999,false);assert.match(await(await fetch(U)).text(),/data-p="999"/);
 await set(999,true);assert.match(await(await fetch(U)).text(),/Sold out/);
 await set(x.price??x.base,!!x.off)});
