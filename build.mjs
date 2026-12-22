import {readFileSync,writeFileSync,mkdirSync,cpSync,readdirSync} from 'node:fs';
import {extname,join} from 'node:path';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp','.woff2':'font/woff2'};
const assets={};
function collect(dir,prefix=''){
 for(const item of readdirSync(dir,{withFileTypes:true})){
  const file=join(dir,item.name),route=prefix+'/'+item.name;
  if(item.isDirectory()){collect(file,route);continue}
  assets[route]=[mime[extname(file)],readFileSync(file).toString('base64')];
 }
}
collect('public');
const api = readFileSync('backend/dns.mjs','utf8') + '\n' + readFileSync('public/sandbox-shell.js','utf8') + '\n' + readFileSync('backend/api.mjs','utf8').replace('import { checkDomain } from "./dns.mjs";','').replace('import { createSandboxShell } from "../public/sandbox-shell.js";','');
const handler=`
export default {async fetch(request,env){
 try{
  const url=new URL(request.url);
  if(url.pathname.startsWith('/api/'))return await api(request,env.DB,request.headers.get('CF-Connecting-IP')||'hosted');
  const entry=assets[url.pathname==='/'?'/index.html':url.pathname];
  if(!Array.isArray(entry))return new Response('Page not found',{status:404});
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  const bytes=Uint8Array.from(atob(entry[1]),c=>c.charCodeAt(0));
  return new Response(request.method==='HEAD'?null:bytes,{headers:{'Content-Type':entry[0],'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"}});
 }catch{return Response.json({error:'Service temporarily unavailable. Please retry.'},{status:500})}
}};
`;
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
writeFileSync('dist/server/index.js',api+'\nconst assets='+JSON.stringify(assets)+';\n'+handler);
cpSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built the hosted application with '+Object.keys(assets).length+' frontend assets.');
