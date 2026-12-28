import { readFileSync, existsSync } from 'node:fs';
const fs = require('fs');
const routes = readFileSync('D:/dev/ddsoft-oa-web/src/router/routes/builtin.ts','utf8');
for (const r of ['/system/user','/system/dept','/system/post','/system/role','/system/role','/svc/basic-copy','/svc/tenant','/system/system/temp/migrate/tenant-package','/menu-admin/group-app-center2','/portal/portal/carousel']) {
  console.log(r, 'in builtin:', routes.includes(`path: '${r}'`));
}
const r2 = readFileSync('D:/dev/ddsoft-oa-web/src/router/routes/index.ts','utf8');
for (const r of ['/wecom/apps','/wecom/apps-standalone','/system/user','/system/role','/system/dept','/system/post','/menu-admin/group-app-center2','/portal/portal/carousel']) {
  console.log(r, 'in routes/index:', r2.includes(`path: '${r}'`));
}
console.log('SYSTEM_USER_ROUTE used in export list:', /SYSTEM_USER_ROUTE/.test(routes.slice(routes.lastIndexOf('export'))));
const tail = routes.slice(-2600);
console.log('TAIL:', tail);