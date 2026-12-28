import { readFileSync } from 'node:fs';
const j=p=>JSON.parse(readFileSync(p,'utf8'));
for (const n of ['helpdocs.config.save','settings.config.save','menu.type.save','carousel.create','org.dept.update','platform.tenant.status']) {
  const a=j('D:/dev/ddsoft-oa-service/spec/actions/'+n+'.json');
  console.log(n, '->', a.input_schema);
}