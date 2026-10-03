// 20261003-chenweihua：用 @vue/compiler-sfc 对改动的两个 vue 文件做编译期语法检查
const { parse, compileTemplate, compileScript } = require('@vue/compiler-sfc');
const fs = require('fs');

const files = [
  'D:/dev/oa-web/src/views/avue-config/index.vue',
  'D:/dev/oa-web/src/views/avuetable/crud/index.vue'
];

let fail = 0;
for (const f of files) {
  const source = fs.readFileSync(f, 'utf-8');
  const { descriptor, errors } = parse(source, { filename: f });
  if (errors && errors.length) {
    fail++;
    console.log('PARSE_ERROR', f, errors.map(e => e.message).join('\n'));
    continue;
  }
  const tpl = compileTemplate({ source: descriptor.template.content, filename: f, id: f });
  if (tpl.errors && tpl.errors.length) {
    fail++;
    console.log('TEMPLATE_ERROR', f, tpl.errors.map(e => e.message).join('\n'));
  }
  try {
    compileScript(descriptor, { id: f });
  } catch (e) {
    fail++;
    console.log('SCRIPT_ERROR', f, e.message);
  }
  if (!tpl.errors || tpl.errors.length === 0) {
    console.log('OK', f);
  }
}
console.log(fail === 0 ? 'ALL_OK' : ('FAIL_COUNT=' + fail));
