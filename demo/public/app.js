(()=>{
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
async function api(url,data,tries=3){try{const r=await fetch(url,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 const j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error),{final:1});return j}
 catch(e){if(!data&&!e.final&&tries>1){await new Promise(z=>setTimeout(z,800));return api(url,data,tries-1)}throw e}}
const track=(type,item)=>api('/api/event',{type,item}).catch(()=>{});
track('view',location.pathname);addEventListener('error',e=>track('error',e.message));
document.addEventListener('click',e=>{const c=e.target.closest('article h3,article,#menu li');if(c)track('dish',(c.querySelector('h3,span')||c).textContent)});
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js');
const box=el('dialog',{style:'width:92%;max-height:85vh;font-size:20px'}),open=el('button',{textContent:'Help'});
document.body.append(box);
const input=(placeholder,type='text')=>el('input',{placeholder,type,style:'width:100%;padding:12px;margin:5px 0;font:inherit'});
const btn=(t,fn)=>el('button',{textContent:t,className:'btn',style:'margin:5px',onclick:()=>Promise.resolve(fn()).catch(e=>alert(e.message))});
let es;const stop=()=>clearInterval(es);box.addEventListener('close',stop);
async function show(){const {user,referrals}=await api('/api/me');box.replaceChildren(btn('Close',()=>{box.close()}),btn('English / हिंदी',lang));
 const fb=input('Aapka sujhaav');box.append(el('h3',{textContent:'Feedback'}),fb,btn('Bhejein',async()=>{await api('/api/feedback',{text:fb.value});fb.value='';alert('Dhanyavaad')}));
 if(!user){const n=input('Naam'),p=input('Mobile number','tel'),w=input('Password (8+)','password'),r=input('Referral code (optional)'),k=input('Admin key (sirf owner)','password');
  box.append(el('h3',{textContent:'Login / Register'}),n,p,w,r,k,btn('Login',async()=>{await api('/api/login',{phone:p.value,password:w.value});show()}),btn('Register',async()=>{await api('/api/register',{name:n.value,phone:p.value,password:w.value,ref:r.value,adminKey:k.value});show()}))}
 else{const log=el('div'),m=input('Message'),to=input('Customer ID (admin reply)');
  const add=x=>log.append(el('p',{textContent:(x.staff?'Restaurant':'Customer '+x.uid)+': '+x.text}));(await api('/api/chat')).items.forEach(add);
  stop();es=setInterval(async()=>{const {items}=await api('/api/chat');log.replaceChildren();items.forEach(add)},5000);
  box.append(el('p',{textContent:`${user.name} | Referral code: ${user.code} | Invite: ${referrals}`}),el('h3',{textContent:'Chat'}),log,...(user.role==='admin'?[to]:[]),m,
   btn('Send',async()=>{await api('/api/chat',{text:m.value,to:to.value});m.value=''}),btn('Logout',async()=>{stop();await api('/api/logout',{});show()}));
  if(user.role==='admin')box.append(btn('Reports',async()=>box.append(el('pre',{style:'white-space:pre-wrap;font-size:14px',textContent:JSON.stringify(await api('/api/admin'),null,1)}))))}}
open.onclick=()=>show().then(()=>box.showModal()).catch(()=>alert('Server se connect nahi ho paya'));

const bk=el('button',{id:'bk',textContent:'Table Book'});
async function booking(){stop();const {user}=await api('/api/me'),n=input('Naam'),p=input('Mobile number','tel'),d=input('Date','date'),g=input('Kitne log','number'),note=input('Note (birthday, family cabin...)');
 const t=el('select',{style:'width:100%;padding:12px;font:inherit'});for(let m=720;m<=1320;m+=30){const v=Math.floor(m/60)+':'+String(m%60).padStart(2,'0');t.append(el('option',{value:v,textContent:v}))}
 d.min=new Date(Date.now()+198e5).toISOString().slice(0,10);if(user){n.value=user.name;p.value=user.phone}
 box.replaceChildren(btn('Close',()=>box.close()),el('h3',{textContent:'Table booking'}),n,p,d,t,g,note,btn('Booking bhejein',async()=>{const r=await api('/api/book',{name:n.value,phone:p.value,date:d.value,time:t.value,guests:+g.value,note:note.value});alert('Request #'+r.id+' mil gayi. Confirm karne ke liye restaurant aapse sampark karega.')}));
 if(user){const {items}=await api('/api/bookings');box.append(el('h3',{textContent:user.role==='admin'?'Aane wali bookings':'Meri bookings'}));
  for(const x of items){const row=el('p',{textContent:`#${x.id} ${x.date} ${x.time}, ${x.guests} log, ${x.name} ${x.phone} [${x.status}] ${x.note}`});
   if(user.role==='admin'){for(const [label,status] of [['Confirm','confirmed'],['Cancel','cancelled']])row.append(btn(label,async()=>{await api('/api/bookings/status',{id:x.id,status});await booking()}));
    row.append(el('a',{textContent:'WhatsApp',target:'_blank',href:'https://wa.me/91'+x.phone+'?text='+encodeURIComponent(`Demo Restaurant: aapki booking #${x.id} (${x.date} ${x.time}) ke baare mein`)}))}
   box.append(row)}}
 if(!box.open)box.showModal()}
document.body.append(el('div',{id:'bar'},el('a',{textContent:'Menu',href:'#menu'}),el('a',{textContent:'Call',href:'tel:+918893656725'}),bk,el('a',{textContent:'Directions',href:'https://maps.app.goo.gl/jTKxX1cFiaZwAnFq8',target:'_blank'}),open));
const IC={'Menu': 'M4 7h16M4 12h16M4 17h10', 'Call': 'M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2', 'Table Book': 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', 'Directions': 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12v-3', 'Help': 'M21 12a8 8 0 01-11.5 7.2L4 21l1.8-5.5A8 8 0 1121 12zM9 12h.01M12 12h.01M15 12h.01'};document.querySelectorAll('#bar>*').forEach(x=>x.insertAdjacentHTML('afterbegin',`<svg class="ic" viewBox="0 0 24 24"><path d="${IC[x.textContent]}"/></svg>`));
const tab=document.querySelector('#bar a[href="#menu"]'),mn=document.getElementById('menu');let tk;const spy=()=>{tk=0;const r=mn.getBoundingClientRect();tab.classList.toggle('on',r.top<innerHeight/2&&r.bottom>innerHeight/2)};addEventListener('scroll',()=>{tk=tk||requestAnimationFrame(spy)},{passive:true});
const h=new Date(Date.now()+198e5),min=h.getUTCHours()*60+h.getUTCMinutes(),on=min>=720&&min<1350;
document.querySelector('.hero>div').prepend(el('span',{className:'status'+(on?'':' shut'),textContent:on?'Khula hai, 10:30 PM tak':'Abhi band, 12 PM se'}),el('br'));
bk.onclick=()=>booking().catch(e=>alert(e.message));
const W={Home:'होम',Menu:'मेनू',About:'हमारे बारे में',Contact:'संपर्क','Explore Menu →':'मेनू देखें →','Visit us':'आइए','Get directions':'रास्ता देखें'};
let hi=false;function lang(){hi=!hi;document.querySelectorAll('nav a,.btn,footer h2').forEach(e=>{if(e.children.length)return;e.dataset.en??=e.textContent;e.textContent=hi?W[e.dataset.en]||e.dataset.en:e.dataset.en})}
})();
