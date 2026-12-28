import { readFileSync } from 'node:fs';
const routes = readFileSync('D:/dev/ddsoft-oa-web/src/router/routes/builtin.ts','utf8');
for (const r of ['/system/user','/system/dept','/system/post','/system/role','/svc/basic-copy','/svc/tenant','/system/system/temp/migrate/tenant-package','/menu-admin/group-app-center2','/portal/portal/carousel','/portal/carousel']) {
  console.log(r, 'in builtin:', routes.includes("path: '"+r+"'"));
}
const r2 = readFileSync('D:/dev/ddsoft-oa-web/src/router/routes/index.ts','utf8');
for (const r of ['/wecom/apps','/wecom/apps-standalone','/system/user','/system/role','/system/dept','/system/post','/menu-admin/group-app-center2','/portal/portal/carousel','/portal/carousel']) {
  console.log(r, 'in index:', r2.includes("path: '"+r+"'"));
}
const m = routes.match(/export const BUILTIN_ROUTES[\s\S]{0,4000}/);
console.log('builtin tail contains SYSTEM_USER_ROUTE:', routes.slice(-3000).includes('SYSTEM_USER_ROUTE'));
console.log(routes.slice(-1800));