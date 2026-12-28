import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const SPEC='D:/dev/ddsoft-oa-service/spec';
const j=p=>JSON.parse(readFileSync(p,'utf8'));
for (const id of ['org-governance','menu-admin','portal-carousel','basic-settings','platform-tenant-governance','app-admin']){
  const u=j(join(SPEC,'ui',id+'.json'));
  console.log('=== UI',id,'feature',u.featureId,'route',u.fallback?.classicRoute,'comp',u.fallback?.component);
  for (const c of u.components||[]){
    console.log(' ',c.type,'source=',c.source||'', 'actions=',JSON.stringify(c.actions||[]),'columns=',JSON.stringify(c.columns||[]),'bindings=',JSON.stringify(c.bindings||[]));
  }
  console.log('  bindings=',JSON.stringify(u.bindings||{}));
}