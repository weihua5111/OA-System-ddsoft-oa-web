// 2026-10-08 chenweihua
// 编译校验 BizSpecificPanel.vue 与 BizConfigDialog.vue（script + template）
const fs = require('node:fs');
const path = require('node:path');
const { parse, compileScript, compileTemplate } = require('@vue/compiler-sfc');

const targets = [
  'src/views/studio/components/panels/BizSpecificPanel.vue',
  'src/views/studio/components/BizConfigDialog.vue'
];

let allOk = true;
for (const rel of targets) {
  const file = path.resolve(rel);
  const src = fs.readFileSync(file, 'utf-8');
  const { descriptor, errors } = parse(src, { filename: rel });
  if (errors.length) {
    console.log(
      `[${rel}] parse errors:`,
      errors.map(e => e.message)
    );
    allOk = false;
    continue;
  }
  try {
    const script = compileScript(descriptor, { id: `check-${rel.replace(/\W+/g, '_')}` });
    console.log(`[${rel}] script ok`);
  } catch (e) {
    console.log(`[${rel}] script FAIL:`, e.message);
    allOk = false;
  }
  try {
    const block = descriptor.template;
    if (block) {
      const tpl = descriptor.template;
      const r = compileTemplate({
        source: tpl.content,
        filename: rel,
        id: 'data-v-check-studio',
        compilerOptions: { bindingMetadata: {} }
      });
      if (r.errors.length) {
        console.log(
          `[${rel}] template FAIL:`,
          r.errors.map(e => e.message || e)
        );
        allOk = false;
      } else {
        console.log(`[${rel}] template ok`);
      }
    }
  } catch (e) {
    console.log(`[${rel}] template FAIL:`, e.message);
    allOk = false;
  }
}
console.log(allOk ? 'ALL_OK' : 'HAS_ERROR');
