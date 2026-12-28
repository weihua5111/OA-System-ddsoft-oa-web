import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const SPEC='D:/dev/ddsoft-oa-service/spec';
const j=p=>JSON.parse(readFileSync(p,'utf8'));
for (const n of ['app.list','app.classify.list','app.detail','org.user.query','org.user.detail','org.tree.query','org.user.role.query','org.dept.query','org.position.query','org.post.list','org.role.query','platform.tenant.query','platform.quota.get','menu.type.list','menu.node.list','carousel.list','carousel.detail','settings.config.list','settings.config.get']){
  const a=j(join(SPEC,'actions',n+'.json'));
  const p=join('D:/dev/ddsoft-oa-service', a.output_schema);
  if(!existsSync(p)){console.log(n,'NO OUTPUT SCHEMA',a.output_schema);continue;}
  const s=j(p);
  const props=s.properties||{};
  const show=Object.entries(props).map(([k,v])=>{
    let t=Array.isArray(v.type)?v.type.join('|'):v.type;
    if(t==='array'&&v.items){ const ip=v.items.properties||v.items; show2(v.items); }
    return k+':'+t;
  });
  function show2(){}
  console.log(n,'|',JSON.stringify(show),'| itemsKeys=',JSON.stringify(props.items?.properties?Object.keys(props.items.properties):(Array.isArray(props.items?.items?.properties)?[]:(props.items?.items?.properties?Object.keys(props.items.items.properties):null))));
}