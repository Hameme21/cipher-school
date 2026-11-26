import {readFileSync,writeFileSync,mkdirSync,cpSync,readdirSync} from 'node:fs';
import {extname,join} from 'node:path';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const assets={};
function collect(dir,prefix=''){
 for(const item of readdirSync(dir,{withFileTypes:true})){
  const file=join(dir,item.name),route=prefix+'/'+item.name;
  if(item.isDirectory()){collect(file,route);continue}
  assets[route]=[mime[extname(file)],readFileSync(file).toString('base64')];
 }
}
collect('public');
const api = readFileSync('backend/dns.mjs','utf8') + '\n' + readFileSync('backend/api.mjs','utf8').replace('import { checkDomain } from "./dns.mjs";','');
const handler=`
export default {async fetch(request,env){
 try{
  const url=new URL(request.url);
  if(url.pathname.startsWith('/api/'))return await api(request,env.DB,request.headers.get('CF-Connecting-IP')||'hosted');
  const entry=assets[url.pathname==='/'?'/index.html':url.pathname];
  if(!Array.isArray(entry))return new Response('Page not found',{status:404});
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  const bytes=Uint8Array.from(atob(entry[1]),c=>c.charCodeAt(0));
  return new Response(request.method==='HEAD'?null:bytes,{headers:{'Content-Type':entry[0],'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});
 }catch{return Response.json({error:'Service temporarily unavailable. Please retry.'},{status:500})}
}};
`;
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
writeFileSync('dist/server/index.js',api+'\nconst assets='+JSON.stringify(assets)+';\n'+handler);
cpSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built the hosted application with '+Object.keys(assets).length+' frontend assets.');
