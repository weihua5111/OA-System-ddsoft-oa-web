import { readFileSync } from 'node:fs';
const j=p=>JSON.parse(readFileSync(p,'utf8'));
for (const n of ['platform.tenant.switch','platform.package.status','platform.package.sync','platform.quota.update','org.user.search','org.dept.list']){
  const a=j('D:/dev/ddsoft-oa-service/spec/actions/'+n+'.json');
  console.log(n,'|',a.capability_type,a.risk,'confirm',a.requires_confirmation,'agent',a.agent_allowed,'|',a.display_name,'|',(a.business_definition||'').slice(0,80));
}