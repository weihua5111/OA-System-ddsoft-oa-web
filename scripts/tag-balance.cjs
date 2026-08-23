const fs = require('fs');
const { parse } = require('@vue/compiler-sfc');

/**
 * 简易 Vue 模板标签配对分析：找出未闭合/多余的标签
 * 说明：忽略 HTML void 元素与自闭合；支持 <template #slot> 等普通标签语义。
 */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

function analyzeTemplate(tplContent) {
  const stack = []; // {tag, line}
  const lines = tplContent.split('\n');
  const tagRe = /<\/?([a-zA-Z][\w-]*)((?:[\s"':=@\w.#[\](),|${}/\\-])*?)(\/?)>/g;
  let m;
  let lastIndex = 0;
  // 先剥离注释与 <script> 等非模板内容
  const clean = tplContent.replace(/<!--[\s\S]*?-->/g, '');
  // 逐行扫描更可靠（tagRe 跨行可能出错）
  let errors = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const re = /<\/?([a-zA-Z][\w-]*)\b([^>]*)>/g;
    let mm;
    while ((mm = re.exec(line)) !== null) {
      const full = mm[0];
      const tag = mm[1];
      const rest = mm[2] || '';
      const selfClose = /\/\s*$/.test(rest) || /^\/\s*/.test(full);
      const isClose = full.startsWith('</');
      if (VOID.has(tag.toLowerCase())) continue;
      if (isClose) {
        const top = stack.pop();
        if (!top) { errors.push(`多余闭合标签 </${tag}> @L${i + 1}`); continue; }
        if (top.tag !== tag) {
          errors.push(`闭合不匹配: </${tag}> @L${i + 1} 与 <${top.tag}> @L${top.line} 不匹配`);
          // 尝试继续匹配：把 top 放回，找匹配项
          stack.push(top);
        }
      } else if (!selfClose) {
        stack.push({ tag, line: i + 1 });
      }
    }
  }
  stack.forEach(s => errors.push(`未闭合标签 <${s.tag}> 起始于 L${s.line}`));
  return errors;
}

const files = process.argv.slice(2);
for (const f of files) {
  if (!fs.existsSync(f)) { console.log(`SKIP ${f}`); continue; }
  const src = fs.readFileSync(f, 'utf8');
  const { descriptor, errors: perr } = parse(src, { filename: f });
  if (!descriptor.template) { console.log(`NO-TPL ${f}`); continue; }
  const tplErrs = analyzeTemplate(descriptor.template.content);
  if (tplErrs.length || perr.length) {
    console.log(`## ${f}`);
    tplErrs.forEach(e => console.log('   ' + e));
  }
}
