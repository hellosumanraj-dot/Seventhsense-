const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rand=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
class Err extends Error{constructor(code,msg){super(msg);this.code=code}}
const fail=(c,m)=>{throw new Err(c,m)};
const text=(v,max=300)=>{v=String(v??'').trim();if(!v||v.length>max)fail(400,'Galat input');return v};
const phoneOk=v=>/^[6-9]\d{9}$/.test(v)?v:fail(400,'10 digit mobile number daalein');
async function hash(pass,salt=rand(16)){const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
 return salt+':'+hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},k,256))}
async function sign(v,secret){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',k,enc.encode(v)))}
export default{async fetch(req,env){
 const url=new URL(req.url);if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 const send=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers});
 const st=(s,a)=>env.DB.prepare(s).bind(...a),all=async(s,...a)=>(await st(s,a).all()).results,one=(s,...a)=>st(s,a).first(),run=(s,...a)=>st(s,a).run();
 try{
  if(!env.SECRET)fail(500,'SECRET set nahi hai');
  const ip=req.headers.get('CF-Connecting-IP')||'local';
  const limit=async(name,max)=>{const r=await one('INSERT INTO hits VALUES(?,?,1) ON CONFLICT(k,win) DO UPDATE SET n=n+1 RETURNING n',name+ip,Math.floor(Date.now()/6e5));if(r.n>max)fail(429,'10 minute baad try karein')};
  const [id,exp,sig]=((req.headers.get('Cookie')||'').match(/sid=([^;]+)/)?.[1]||'').split('.');
  const u=sig&&exp>Date.now()&&sig===await sign(id+'.'+exp,env.SECRET)?await one('SELECT id,name,phone,code,role FROM users WHERE id=?',+id):null;
  const need=admin=>{if(!u)fail(401,'Login karein');if(admin&&u.role!=='admin')fail(403,'Sirf admin')};
  let b={};if(req.method==='POST'){if(!/json/.test(req.headers.get('Content-Type')))fail(415,'JSON chahiye');const raw=await req.text();if(raw.length>5000)fail(413,'Bahut bada');try{b=JSON.parse(raw)}catch{fail(400,'Galat JSON')}}
  const login=async uid=>{const v=uid+'.'+(Date.now()+6048e5);headers['Set-Cookie']=`sid=${v}.${await sign(v,env.SECRET)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${url.protocol==='https:'?'; Secure':''}`;return send({ok:true})};
  switch(req.method+' '+url.pathname){
   case'GET /api/health':await one('SELECT 1');return send({ok:true});
   case'GET /api/me':return send({user:u,referrals:u?(await one('SELECT COUNT(*) n FROM users WHERE ref=?',u.id)).n:0});
   case'POST /api/register':{await limit('reg',8);const phone=phoneOk(b.phone),pass=text(b.password,100);if(pass.length<8)fail(400,'Password 8+ akshar ka rakhein');
    if(await one('SELECT 1 x FROM users WHERE phone=?',phone))fail(409,'Number pehle se registered hai');
    const admin=phone===env.ADMIN_PHONE;if(admin&&(!env.ADMIN_KEY||b.adminKey!==env.ADMIN_KEY))fail(403,'Admin key chahiye');
    const ref=await one('SELECT id FROM users WHERE code=?',String(b.ref||'').toUpperCase());
    const r=await run('INSERT INTO users(name,phone,pass,code,ref,role) VALUES(?,?,?,?,?,?)',text(b.name,50),phone,await hash(pass),rand(4).toUpperCase(),ref?.id??null,admin?'admin':'user');return login(r.meta.last_row_id)}
   case'POST /api/login':{await limit('login',10);const x=await one('SELECT id,pass FROM users WHERE phone=?',String(b.phone));
    if(!x||await hash(String(b.password),x.pass.split(':')[0])!==x.pass)fail(401,'Number ya password galat');return login(x.id)}
   case'POST /api/logout':headers['Set-Cookie']='sid=; Path=/; Max-Age=0';return send({ok:true});
   case'POST /api/book':{await limit('book',5);const date=text(b.date,10),time=text(b.time,5),guests=Number(b.guests);
    const now=Date.now()+198e5,iso=t=>new Date(t).toISOString();
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!/^(1[2-9]|2[01]):(00|30)$|^22:00$/.test(time))fail(400,'Time 12 PM se 10 PM ke beech chunein');
    if(date+'T'+time<=iso(now).slice(0,16)||date>iso(now+60*864e5).slice(0,10))fail(400,'Aane wale 60 din mein se chunein');
    if(!Number.isInteger(guests)||guests<1||guests>30)fail(400,'Guests 1 se 30');
    try{const r=await run('INSERT INTO bookings(uid,name,phone,date,time,guests,note) VALUES(?,?,?,?,?,?,?)',u?.id??null,text(b.name,50),phoneOk(b.phone),date,time,guests,String(b.note||'').slice(0,200));return send({id:r.meta.last_row_id,status:'pending'})}
    catch(e){if(/UNIQUE/.test(e.message))fail(409,'Is time ki booking pehle se hai');throw e}}
   case'GET /api/bookings':need();return send({items:u.role==='admin'?await all('SELECT * FROM bookings WHERE date>=? ORDER BY date,time LIMIT 100',new Date(Date.now()+198e5).toISOString().slice(0,10)):await all('SELECT * FROM bookings WHERE uid=? ORDER BY id DESC LIMIT 10',u.id)});
   case'POST /api/bookings/status':need(1);if(!['confirmed','cancelled'].includes(b.status))fail(400,'Galat status');await run('UPDATE bookings SET status=? WHERE id=?',b.status,+b.id);return send({ok:true});
   case'POST /api/feedback':await limit('fb',5);await run('INSERT INTO feedback(uid,text) VALUES(?,?)',u?.id??null,text(b.text));return send({ok:true});
   case'GET /api/chat':need();return send({items:(u.role==='admin'?await all('SELECT * FROM chat ORDER BY id DESC LIMIT 50'):await all('SELECT * FROM chat WHERE uid=? ORDER BY id DESC LIMIT 50',u.id)).reverse()});
   case'POST /api/chat':{need();await limit('chat',60);const staff=u.role==='admin'?1:0,uid=staff?+b.to:u.id;if(!await one('SELECT 1 x FROM users WHERE id=?',uid))fail(400,'Customer ID galat');await run('INSERT INTO chat(uid,staff,text) VALUES(?,?,?)',uid,staff,text(b.text));return send({ok:true})}
   case'POST /api/event':await limit('ev',200);if(['view','dish','error'].includes(b.type))await run('INSERT INTO events VALUES(?,?,1) ON CONFLICT(type,item) DO UPDATE SET n=n+1',b.type,String(b.item||'').slice(0,100));return send({ok:true});
   case'GET /api/recommend':return send({items:await all("SELECT item,n FROM events WHERE type='dish' ORDER BY n DESC LIMIT 4")});
   case'GET /api/admin':need(1);return send({feedback:await all('SELECT * FROM feedback ORDER BY id DESC LIMIT 30'),analytics:await all('SELECT * FROM events ORDER BY n DESC LIMIT 30')});
   default:fail(404,'Nahi mila')}
 }catch(e){if(!(e instanceof Err))console.error(e.stack);return send({error:e instanceof Err?e.message:'Server error'},e.code>=400?e.code:500)}
}};
