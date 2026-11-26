const hex = bytes => Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
const encode = value => new TextEncoder().encode(value);
const digest = async text => hex(await crypto.subtle.digest('SHA-256', encode(text)));
const rand = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function passwordHash(password,salt) {
  const key = await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encode(salt),iterations:100000,hash:'SHA-256'},key,256));
}
function reply(body,status=200,headers={}) {return Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}})}
function siteUrl(raw) {
  if(typeof raw!=='string'||!raw.trim()||raw.length>2048) return '';
  try {
    const u=new URL(raw.includes('://')?raw:'https://'+raw);
    if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(u.hostname))return '';
    return u.origin;
  } catch{return ''}
}
async function throttle(db,key,limit,window) {
  const now=Date.now();
  const count=await db.prepare('INSERT INTO attempts(key,count,until_time) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until_time<=? THEN 1 ELSE count+1 END, until_time=CASE WHEN until_time<=? THEN excluded.until_time ELSE until_time END RETURNING count').bind(key,now+window,now,now).first();
  return count.count>limit;
}
export async function api(req,db,clientKey='local') {
  const u=new URL(req.url), route=u.pathname.slice(5),post=req.method==='POST';
  if(req.method!=='GET'&&!post)return reply({error:'Method unavailable.'},405);
  let body={};
  if(post){
    const origin=req.headers.get('origin');
    if(origin&&origin!==u.origin)return reply({error:'Please submit this form from CipherSchool.'},403);
    if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'A JSON request is required.'},415);
    const raw=await req.text();if(raw.length>10000)return reply({error:'Request too large.'},413);
    try{body=JSON.parse(raw);if(!body||typeof body!=='object')throw Error()}catch{return reply({error:'Invalid form data.'},400)}
  }
  const token=(req.headers.get('cookie')||'').match(/(?:^|;\s*)cipher_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const get=(sql,...params)=>db.prepare(sql).bind(...params).first();
  const run=(sql,...params)=>db.prepare(sql).bind(...params).run();
  const all=async(sql,...params)=>(await db.prepare(sql).bind(...params).all()).results;
  const user=token?await get('SELECT u.id,u.name,u.email,u.phone,u.website FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?',await digest(token),Date.now()):null;
  const cookie=(v,age)=>'cipher_session='+v+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(u.protocol==='https:'?'; Secure':'');
  if(route==='session'&&!post)return reply({user});
  if(post&&(route==='signup'||route==='login')){
    if(await throttle(db,'auth:'+await digest(clientKey),50,600000))return reply({error:'Too many attempts. Try again in ten minutes.'},429);
    const email=String(body.email||'').trim().toLowerCase(),pw=body.password;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof pw!=='string'||pw.length>256)return reply({error:'Enter a valid email and password.'},400);
    let id;
    if(route==='signup'){
      const name=String(body.name||'').trim(),phone=String(body.phone||'').trim(), website=siteUrl(body.website);
      if(!name||name.length>100||!/^\+?[\d\s().-]{7,30}$/.test(phone)||pw.length<12||(body.website&&!website))return reply({error:'Check your name, phone, website, and password (12 or more characters).'},400);
      id=crypto.randomUUID();const salt=rand();
      const created=await get('INSERT INTO users(id,name,phone,email,password,salt,website) VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id',id,name,phone,email,await passwordHash(pw,salt),salt,website);
      if(!created)return reply({error:'An account with this email already exists. Log in to continue.'},409);
    }else{
      const record=await get('SELECT id,password,salt FROM users WHERE email=?',email);
      const hash=await passwordHash(pw,record?.salt||'cipherschool');
      if(!record||hash!==record.password)return reply({error:'Email or password is incorrect.'},401);
      id=record.id;
    }
    const secret=rand();
    await run('INSERT INTO sessions VALUES(?,?,?)',await digest(secret),id,Date.now()+604800000);
    return reply({user:await get('SELECT id,name,email,phone,website FROM users WHERE id=?',id)},200,{'Set-Cookie':cookie(secret,604800)});
  }
  if(route==='logout'&&post){if(token)await run('DELETE FROM sessions WHERE token=?',await digest(token));return reply({ok:true},200,{'Set-Cookie':cookie('',0)})}
  if(!user)return reply({error:'Log in to open your workspace.'},401);
  if(route==='progress'){
    if(post){if(!Number.isInteger(body.step)||body.step<0||body.step>3)return reply({error:'Unknown lesson.'},400);await run('INSERT OR IGNORE INTO progress VALUES(?,?)',user.id,body.step)}
    return reply({steps:(await all('SELECT step FROM progress WHERE user_id=? ORDER BY step',user.id)).map(r=>r.step)});
  }
  if(route==='requests'){
    if(post){const website=siteUrl(body.website);
      if(!website||body.authorized!==true)return reply({error:'Enter a public website and confirm your authorization.'},400);
      if(await throttle(db,'request:'+user.id,8,3600000))return reply({error:'Request limit reached. Please try again in one hour.'},429);
      await run('INSERT INTO requests VALUES(?,?,?,?)',crypto.randomUUID(),user.id,website,new Date().toISOString());
      await run('UPDATE users SET website=? WHERE id=?',website,user.id);
    }
    return reply({requests:await all('SELECT id,website,created FROM requests WHERE user_id=? ORDER BY created DESC',user.id)});
  }
  if(route==='terminal'&&post){
    const cmd=String(body.command||'').trim().toLowerCase();
    if(cmd==='help')return reply({output:'help         Show available commands\nnpm install  Initialize the training console\nstatus       Show your registered website\ncheck dns    Read public email-policy records\nclear        Clear the console'});
    if(cmd==='npm install')return reply({output:'Training console initialized (simulated install).\nReady. Type check dns to inspect your website’s public records.'});
    if(cmd==='status')return reply({output:'Student: '+user.name+'\nWebsite: '+(user.website||'Add a website in the assessment form.')});
    if(cmd!=='check dns')return reply({output:'Unknown command. Type help to see available commands.'});
    if(!user.website)return reply({error:'Submit a website using the assessment form first.'},400);
    if(await throttle(db,'dns:'+user.id,12,600000))return reply({error:'DNS check limit reached. Try again in ten minutes.'},429);
    const domain=new URL(user.website).hostname;
    async function records(host,prefix){
      const res=await fetch('https://dns.google/resolve?type=TXT&name='+encodeURIComponent(host),{signal:AbortSignal.timeout(7000)});
      if(!res.ok)throw Error();
      const data=await res.json();if(![0,3].includes(data.Status))throw Error();
      return (data.Answer||[]).filter(r=>r.type===16).map(r=>r.data.replaceAll('"','')).find(r=>r.toLowerCase().startsWith(prefix))||'No matching record at this hostname.';
    }
    try{const [spf,dmarc]=await Promise.all([records(domain,'v=spf1'),records('_dmarc.'+domain,'v=dmarc1')]);return reply({output:domain+' · public DNS\nSPF: '+spf+'\nDMARC: '+dmarc+'\n\nRecords apply to this hostname. Parent-domain policies may also apply.'})}catch{return reply({error:'The public DNS resolver is unavailable. Please retry.'},503)}
  }
  return reply({error:'Unknown endpoint.'},404);
}
