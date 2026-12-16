const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PORT = Number(process.env.PORT || 3000);
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ChangeThisAdminPassword123!';
const dataDir = path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'events.json');
fs.mkdirSync(dataDir, {recursive:true});
let events;
try { events = JSON.parse(fs.readFileSync(dataFile, 'utf8')); }
catch {
  events = [
    {id:1,title:'CodeSprint 2026',category:'Technical',date:'2026-12-20',venue:'Computer Lab 1',capacity:30,description:'A friendly inter-department coding challenge.',registrations:[]},
    {id:2,title:'Campus Cultural Night',category:'Cultural',date:'2026-12-22',venue:'Main Auditorium',capacity:80,description:'Music, dance and performances by students.',registrations:[]},
    {id:3,title:'UI/UX Design Workshop',category:'Workshop',date:'2026-12-24',venue:'Seminar Hall',capacity:25,description:'Learn practical interface design techniques.',registrations:[]}
  ]; save();
}
const users = new Map();
const sessions = new Map();
function save(){fs.writeFileSync(dataFile,JSON.stringify(events,null,2));}
function hash(p,s=crypto.randomBytes(16).toString('hex')){return {salt:s,hash:crypto.scryptSync(p,s,64).toString('hex')};}
function verify(p,r){const h=crypto.scryptSync(p,r.salt,64);return crypto.timingSafeEqual(h,Buffer.from(r.hash,'hex'));}
function cookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),decodeURIComponent(x.slice(i+1))];}));}
function user(req){const sid=cookies(req).eventflow_session;return sid?sessions.get(sid):null;}
function send(res,status,data,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(data));}
function readBody(req){return new Promise((resolve,reject)=>{let s='';req.on('data',c=>{s+=c;if(s.length>1000000)reject(Error('Request too large'));});req.on('end',()=>{try{resolve(s?JSON.parse(s):{});}catch{reject(Error('Invalid JSON'));}});req.on('error',reject);});}
function need(req,res,role){const u=user(req);if(!u){send(res,401,{error:'Please log in first.'});return null;}if(role&&u.role!==role){send(res,403,{error:'You do not have permission.'});return null;}return u;}
function summary(e){const regs=e.registrations.filter(r=>r.status==='Registered');return {...e,registeredCount:regs.length,waitlistCount:e.registrations.filter(r=>r.status==='Waitlisted').length,availableSeats:Math.max(0,e.capacity-regs.length)};}
function promote(e){if(e.registrations.filter(r=>r.status==='Registered').length<e.capacity){const r=e.registrations.find(x=>x.status==='Waitlisted');if(r)r.status='Registered';}}
function validText(x,n){return typeof x==='string'&&x.trim().length>0&&x.trim().length<=n;}
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);
 try{
  if(req.method==='GET'&&url.pathname==='/api/health')return send(res,200,{status:'ok'});
  if(req.method==='POST'&&url.pathname==='/api/auth/register'){
   const b=await readBody(req);
   if(!validText(b.name,80)||!validText(b.email,120)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)||typeof b.password!=='string'||b.password.length<8)return send(res,400,{error:'Enter a name, valid email and password of at least 8 characters.'});
   const email=b.email.trim().toLowerCase();if(users.has(email))return send(res,409,{error:'Account already exists. Please log in.'});
   users.set(email,{name:b.name.trim(),email,password:hash(b.password)});
   const sid=crypto.randomBytes(32).toString('hex');sessions.set(sid,{name:b.name.trim(),email,role:'student'});
   return send(res,201,{user:userFromSession(sid)},{'Set-Cookie':`eventflow_session=${sid}; HttpOnly; SameSite=Lax; Path=/`});
  }
  if(req.method==='POST'&&url.pathname==='/api/auth/login'){
   const b=await readBody(req);let u;
   if(b.role==='admin'){
    if(b.username!==ADMIN_USERNAME||typeof b.password!=='string'||b.password!==ADMIN_PASSWORD)return send(res,401,{error:'Incorrect admin username or password.'});
    u={name:'Administrator',email:ADMIN_USERNAME,role:'admin'};
   }else{
    const email=String(b.email||'').trim().toLowerCase(),record=users.get(email);
    if(!record||typeof b.password!=='string'||!verify(b.password,record.password))return send(res,401,{error:'Incorrect student email or password.'});
    u={name:record.name,email,role:'student'};
   }
   const sid=crypto.randomBytes(32).toString('hex');sessions.set(sid,u);
   return send(res,200,{user:u},{'Set-Cookie':`eventflow_session=${sid}; HttpOnly; SameSite=Lax; Path=/`});
  }
  if(req.method==='POST'&&url.pathname==='/api/auth/logout'){const sid=cookies(req).eventflow_session;if(sid)sessions.delete(sid);return send(res,200,{ok:true},{'Set-Cookie':'eventflow_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'});}
  if(req.method==='GET'&&url.pathname==='/api/auth/me')return send(res,200,{user:user(req)||null});
  if(req.method==='GET'&&url.pathname==='/api/events')return send(res,200,events.map(summary));

  if(req.method==='POST'&&url.pathname==='/api/admin/events'){
   if(!need(req,res,'admin'))return;const b=await readBody(req);
   if(!validText(b.title,100)||!validText(b.category,40)||!validText(b.date,20)||!validText(b.venue,100)||!Number.isInteger(Number(b.capacity))||Number(b.capacity)<1)return send(res,400,{error:'Complete all fields and enter a positive capacity.'});
   const e={id:Math.max(0,...events.map(x=>x.id))+1,title:b.title.trim(),category:b.category,date:b.date,venue:b.venue.trim(),capacity:Number(b.capacity),description:String(b.description||'').slice(0,300),registrations:[]};
   events.push(e);save();return send(res,201,{message:'Event created.'});
  }
  const am=url.pathname.match(/^\/api\/admin\/events\/(\d+)$/);
  if(am&&req.method==='PUT'){
   if(!need(req,res,'admin'))return;const b=await readBody(req),e=events.find(x=>x.id===Number(am[1]));
   if(!e)return send(res,404,{error:'Event not found.'});
   const confirmed=e.registrations.filter(r=>r.status==='Registered').length;
   if(!validText(b.title,100)||!validText(b.category,40)||!validText(b.date,20)||!validText(b.venue,100)||!Number.isInteger(Number(b.capacity))||Number(b.capacity)<confirmed)return send(res,400,{error:`Capacity must be at least ${confirmed}; complete all fields.`});
   Object.assign(e,{title:b.title.trim(),category:b.category,date:b.date,venue:b.venue.trim(),capacity:Number(b.capacity),description:String(b.description||'').slice(0,300)});save();return send(res,200,{message:'Event updated.'});
  }
  if(am&&req.method==='DELETE'){
   if(!need(req,res,'admin'))return;const i=events.findIndex(x=>x.id===Number(am[1]));if(i<0)return send(res,404,{error:'Event not found.'});events.splice(i,1);save();return send(res,200,{message:'Event deleted.'});
  }
  if(req.method==='GET'&&url.pathname==='/api/admin/registrations'){
   if(!need(req,res,'admin'))return;return send(res,200,events.flatMap(e=>e.registrations.map(r=>({...r,eventTitle:e.title,eventId:e.id}))));
  }
  const em=url.pathname.match(/^\/api\/events\/(\d+)\/(register|cancel|attendance)$/);
  if(em){
   const role=em[2]==='attendance'?'admin':'student',u=need(req,res,role);if(!u)return;
   const e=events.find(x=>x.id===Number(em[1]));if(!e)return send(res,404,{error:'Event not found.'});
   if(req.method==='POST'&&em[2]==='register'){
    if(e.registrations.some(r=>r.email===u.email))return send(res,409,{error:'Already registered or waitlisted.'});
    const status=e.registrations.filter(r=>r.status==='Registered').length<e.capacity?'Registered':'Waitlisted';
    e.registrations.push({id:crypto.randomUUID(),name:u.name,email:u.email,status,attended:false});save();return send(res,201,{message:status==='Registered'?'Registration confirmed.':'Event full: added to waitlist.'});
   }
   if(req.method==='POST'&&em[2]==='cancel'){
    const i=e.registrations.findIndex(r=>r.email===u.email);if(i<0)return send(res,404,{error:'Registration not found.'});
    const confirmed=e.registrations[i].status==='Registered';e.registrations.splice(i,1);if(confirmed)promote(e);save();return send(res,200,{message:'Registration cancelled.'});
   }
   if(req.method==='POST'&&em[2]==='attendance'){
    const b=await readBody(req),r=e.registrations.find(x=>x.id===b.registrationId);if(!r)return send(res,404,{error:'Registration not found.'});if(r.status!=='Registered')return send(res,400,{error:'Only confirmed students can be marked present.'});r.attended=!r.attended;save();return send(res,200,{message:'Attendance updated.'});
   }
  }
  if(req.method==='GET'&&url.pathname==='/api/student/registrations'){
   const u=need(req,res,'student');if(!u)return;return send(res,200,events.flatMap(e=>e.registrations.filter(r=>r.email===u.email).map(r=>({...r,eventTitle:e.title,eventId:e.id,date:e.date,venue:e.venue}))));
  }
  if(req.method==='GET'){
   const rel=url.pathname==='/'?'index.html':url.pathname.slice(1),base=path.resolve(__dirname,'public'),file=path.resolve(base,rel);
   if(!file.startsWith(base+path.sep))return send(res,403,{error:'Forbidden'});
   fs.readFile(file,(err,buf)=>{if(err){res.writeHead(404);return res.end('Not found');}const ext=path.extname(file);res.writeHead(200,{'Content-Type':ext==='.html'?'text/html':ext==='.css'?'text/css':ext==='.js'?'text/javascript':'application/octet-stream'});res.end(buf);});return;
  }
  send(res,404,{error:'Not found.'});
 }catch(err){send(res,400,{error:err.message||'Request failed.'});}
});
function userFromSession(id){return sessions.get(id);}
server.listen(PORT,()=>console.log(`EventFlow ready at http://localhost:${PORT}`));
