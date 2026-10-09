/**
 * 20261009-chenweihua：单文件组件编译期自检脚本。
 *
 * 用途：对指定的 .vue 文件跑 parse + compileScript + compileTemplate，
 * 在不启动 dev server 的前提下快速发现语法/结构错误。
 * 遵守项目「改 .ts/.vue 后必须自检」的门禁纪律，也避免全仓 vue-tsc 的大量存量报错干扰判断。
 *
 * 用法：node check_sfc.cjs <file.vue> [more.vue ...]
 * 退出码：全部通过为 0，任一失败为 1。
 */

const fs = require('node:fs');
const path = require('node:path');
const { parse, compileScript, compileTemplate } = require('@vue/compiler-sfc');

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('用法: node check_sfc.cjs <file.vue> [more.vue ...]');
  process.exit(1);
}

let failed = 0;

for (const file of files) {
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) {
    console.error(`SKIP  ${file} (文件不存在)`);
    failed += 1;
    continue;
  }
  const source = fs.readFileSync(abs, 'utf8');
  const id = abs.replace(/\\/g, '/');
  try {
    const { descriptor, errors: parseErrors } = parse(source, { filename: id });
    if (parseErrors && parseErrors.length) {
      throw new Error(`parse: ${parseErrors.map(e => e.message).join('; ')}`);
    }
    // 有 script 才编译 script；纯模板组件跳过
    if (descriptor.script || descriptor.scriptSetup) {
      compileScript(descriptor, { id });
    }
    if (descriptor.template) {
      const result = compileTemplate({
        source: descriptor.template.content,
        filename: id,
        id
      });
      if (result.errors && result.errors.length) {
        throw new Error(`template: ${[].concat(result.errors).map(e => e.message || e).join('; ')}`);
      }
    }
    console.log(`OK    ${file}`);
  } catch (error) {
    console.error(`FAIL  ${file}\n      ${error && error.message ? error.message : error}`);
    failed += 1;
  }
}

console.log(failed === 0 ? 'ALL_OK' : `FAILED ${failed}/${files.length}`);
process.exit(failed === 0 ? 0 : 1);