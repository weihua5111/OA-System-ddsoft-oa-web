import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const SPEC='D:/dev/ddsoft-oa-service/spec';
const j=p=>JSON.parse(readFileSync(p,'utf8'));
const actions=['app.create','app.update','app.status','app.classify.save','org.user.create','org.user.update','org.user.status','org.user.role.grant','org.user.reset-password','org.dept.create','org.dept.update','platform.tenant.create','platform.tenant.update','platform.tenant.status','platform.package.save','org.position.create','org.position.update','menu.type.save','menu.type.set-default','menu.type.copy','menu.node.save','menu.node.sort','org.role.create','org.role.update','org.role.status','org.role.data-scope','org.role.auth-user.grant','org.role.auth-user.revoke','carousel.create','carousel.update','carousel.image.add','carousel.image.update','carousel.image.sort','settings.config.save','app.delete','org.user.delete','org.dept.delete','org.position.delete','menu.type.delete','menu.node.delete','org.role.delete','carousel.delete','carousel.image.delete'];
const depth=o=>{ if(o===null||typeof o!=='object') return 0; let d=1; for(const v of Object.values(o)) d=Math.max(d,1+depth(v)); return d; };
for (const name of actions){
  const a=j(join(SPEC,'actions',name+'.json'));
  const p=join('D:/dev/ddsoft-oa-service', a.input_schema);
  if(!existsSync(p)){ console.log(name,'NO_SCHEMA',a.input_schema); continue; }
  const s=j(p); const props=s.properties||{}; const req=s.required||[];
  const desc=Object.entries(props).map(([k,v])=>{
    const t=Array.isArray(v.type)?v.type.join('|'):v.type;
    let extra='';
    if(t==='array'||t==='object') extra='(items:'+(v.items?.type||v.items?.$ref||'obj')+',keys:'+Object.keys(v.properties||v.items?.properties||{}).length+')';
    if(Array.isArray(v.enum)) extra+=' enum['+v.enum.length+']';
    if(v.format) extra+=' fmt:'+v.format;
    return k+':'+t+(req.includes(k)?'*':'')+extra;
  }).join(', ');
  console.log(`${name} | risk=${a.risk} agent=${a.agent_allowed} confirm=${a.requires_confirmation} | props=${Object.keys(props).length} depth=${depth(s)} | ${desc}`);
}