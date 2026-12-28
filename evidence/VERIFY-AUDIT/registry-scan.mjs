import { readFileSync } from 'node:fs';
const reg = JSON.parse(readFileSync('D:/dev/ddsoft-oa-service/spec/features/registry.json','utf8'));
for (const id of ['ORG-GOVERNANCE','PLATFORM-TENANT-GOVERNANCE','APP-ADMIN','MENU-ADMIN','PORTAL-CAROUSEL','BASIC-SETTINGS']){
  const r = reg.find(x=>x.feature_id===id);
  console.log(id, '| route:', r?.classic_hci?.route, '| component:', r?.classic_hci?.component, '| actions:', JSON.stringify(r?.actions));
}