const enc=new TextEncoder,b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const sign=async(env,s)=>b64(await crypto.subtle.sign('HMAC',await crypto.subtle.importKey('raw',enc.encode(env.SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']),enc.encode(s)));
const pbkdf=async(pass,salt)=>b64(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']),256));
const json=(b,status=200,h={})=>new Response(JSON.stringify(b),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...h}});
const str=(v,n)=>String(v??'').trim().slice(0,n);
const RE=/(<b>₹)(\d+)(<\/b><button data-n="([^"]*)" data-p=")\d+"/g;
const all=async(env,sql,...a)=>(await env.DB.prepare(sql).bind(...a).all()).results;
const run=(env,sql,...a)=>env.DB.prepare(sql).bind(...a).run();
const home=(env,url)=>env.ASSETS.fetch(new URL('/',url)).then(r=>r.text());
async function who(req,env){const t=/(?:^|; )s=([^;]+)/.exec(req.headers.get('cookie')||'');if(!t)return;const[p,m]=t[1].split('.');
 if(m!==await sign(env,p))return;const d=JSON.parse(atob(p));if(d.e<Date.now())return;
 if(d.u==='admin')return{name:'admin',role:'admin'};
 if((await all(env,'SELECT n FROM users WHERE n=?',d.u)).length)return{name:d.u,role:'staff'}}
async function api(req,env,url){
 const p=url.pathname,m=req.method,ip=req.headers.get('cf-connecting-ip')||'local';
 if(m==='POST'&&!(req.headers.get('content-type')||'').startsWith('application/json'))return json({error:'JSON only'},415);
 const raw=m==='POST'?await req.text():'';if(raw.length>1e4)return json({error:'Bahut bada'},413);
 const b=JSON.parse(raw||'{}');
 const limited=async k=>!(await env.RL.limit({key:k+ip})).success;
 if(p==='/api/login'&&m==='POST'){if(await limited('l'))return json({error:'1 minute baad try karein'},429);
  const n=str(b.user,30),pass=String(b.pass??'');let ok=false;
  if(n==='admin')ok=await sign(env,pass)===await sign(env,env.ADMIN_PASSWORD);
  else{const[u]=await all(env,'SELECT * FROM users WHERE n=?',n);if(u)ok=await pbkdf(pass,u.salt)===u.hash}
  if(!ok)return json({error:'Galat login'},401);
  const d=btoa(JSON.stringify({u:n,e:Date.now()+288e5}));
  return json({ok:1},200,{'Set-Cookie':`s=${d}.${await sign(env,d)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`})}
 if(p==='/api/order'&&m==='POST'){if(await limited('o'))return json({},429);
  await run(env,'INSERT OR IGNORE INTO orders VALUES(?,?,?,?,?,?)',crypto.randomUUID(),str(b.key,40),str(b.items,1500),Math.max(0,+b.total||0),'new',Date.now());return json({ok:1})}
 if(p==='/api/chat'){const id=str(m==='POST'?b.cid:url.searchParams.get('cid'),40);if(!/^[\w-]{36}$/.test(id))return json({error:'bad id'},400);
  if(m==='POST'){const t=str(b.text,500);if(!t||await limited('c'))return json({},429);await run(env,'INSERT INTO chats VALUES(?,?,?,?)',id,'customer',t,Date.now())}
  return json(await all(env,'SELECT sender AS "from",text,at FROM chats WHERE cid=? ORDER BY at',id))}
 if(p==='/api/booking'){const cid=str(m==='POST'?b.cid:url.searchParams.get('cid'),40);if(!/^[\w-]{36}$/.test(cid))return json({error:'Invalid request'},400);
  if(m==='POST'){if(await limited('b'))return json({error:'Too many requests'},429);
   if(b.cancel)await run(env,"UPDATE bookings SET status='cancelled' WHERE id=? AND cid=?",str(b.id,40),cid);
   else{const date=str(b.date,10),time=str(b.time,5),g=Math.round(+b.guests),name=str(b.name,50),phone=str(b.phone,10),day=n=>new Date(Date.now()+198e5+n*864e5).toISOString().slice(0,10);
    if(!(date>=day(0)&&date<=day(13))||!/^(1[2-9]|2[01]):(00|30)$/.test(time)||!(g>0&&g<=20)||!name||!/^\d{10}$/.test(phone))return json({error:'Please check your details'},400);
    await run(env,'INSERT OR IGNORE INTO bookings VALUES(?,?,?,?,?,?,?,?,?,?)',str(b.id,40),cid,date,time,g,name,phone,str(b.occasion,30),str(b.note,200),'pending')}}
  return json(await all(env,'SELECT id,date,time,guests,status FROM bookings WHERE cid=? ORDER BY date DESC,time DESC LIMIT 10',cid))}
 const me=await who(req,env);if(!me)return json({error:'Login karein'},401);
 if(p==='/api/logout')return json({ok:1},200,{'Set-Cookie':'s=; Path=/; Max-Age=0'});
 const boss=me.role==='admin';
 if(p==='/api/admin/data'){const chats={};for(const c of(await all(env,'SELECT * FROM chats ORDER BY at DESC LIMIT 500')).reverse())(chats[c.cid]??=[]).push({from:c.sender,text:c.text,at:c.at});
  let menu=[];if(boss){const o=new Map((await all(env,'SELECT * FROM menu')).map(x=>[x.n,x]));menu=[...new Map([...(await home(env,url)).matchAll(RE)].map(x=>[x[4],{base:+x[2],...o.get(x[4]),n:x[4]}])).values()]}
  return json({me,chats,menu,bookings:await all(env,'SELECT * FROM bookings ORDER BY date DESC,time DESC LIMIT 200'),orders:await all(env,'SELECT * FROM orders ORDER BY at DESC LIMIT 200'),users:boss?[{n:'admin',role:'admin'},...await all(env,"SELECT n,'staff' AS role FROM users")]:[]})}
 if(p==='/api/admin/status'&&m==='POST'){if(['new','preparing','done','cancelled'].includes(b.status))await run(env,'UPDATE orders SET status=? WHERE id=?',b.status,str(b.id,40));return json({ok:1})}
 if(p==='/api/admin/reply'&&m==='POST'){const t=str(b.text,500);if(t)await run(env,'INSERT INTO chats VALUES(?,?,?,?)',str(b.cid,40),'staff',t,Date.now());return json({ok:1})}
 if(p==='/api/admin/booking'&&m==='POST'){if(['confirmed','rejected','completed'].includes(b.status))await run(env,'UPDATE bookings SET status=? WHERE id=?',b.status,str(b.id,40));return json({ok:1})}
 if(!boss)return json({error:'Sirf admin'},403);
 if(p==='/api/admin/menu'&&m==='POST'){const price=Math.round(+b.price);if(!(price>0&&price<1e5))return json({error:'Galat price'},400);
  await run(env,'INSERT OR REPLACE INTO menu VALUES(?,?,?)',str(b.n,100),price,b.off?1:0);return json({ok:1})}
 if(p==='/api/admin/user'&&m==='POST'){const n=str(b.user,30),pass=String(b.pass??'');if(!/^[a-z0-9]{3,30}$/.test(n)||n==='admin'||pass.length<8)return json({error:'Naya username aur 8+ password'},400);
  const salt=crypto.randomUUID();const r=await run(env,'INSERT OR IGNORE INTO users VALUES(?,?,?)',n,await pbkdf(pass,salt),salt);return r.meta.changes?json({ok:1}):json({error:'Username pehle se hai'},400)}
 if(p==='/api/admin/backup')return json({orders:await all(env,'SELECT * FROM orders'),chats:await all(env,'SELECT * FROM chats'),menu:await all(env,'SELECT * FROM menu'),bookings:await all(env,'SELECT * FROM bookings')},200,{'Content-Disposition':'attachment; filename=backup.json'});
 return json({error:'Not found'},404)}
export default{async fetch(req,env){const url=new URL(req.url);try{
 if(url.pathname.startsWith('/api/'))return await api(req,env,url);
 const o=new Map((await all(env,'SELECT * FROM menu').catch(()=>[])).map(x=>[x.n,x]));
 const html=(await home(env,url)).replace(RE,(s,a,old,mid,n)=>{const x=o.get(n);return !x?s:x.off?`<b>Sold out</b><button disabled data-n="${n}" data-p=""`:a+x.price+mid+x.price+'"'});
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}})
}catch(e){console.error(JSON.stringify({path:url.pathname,error:e.message}));return json({error:'Server error'},500)}}};
