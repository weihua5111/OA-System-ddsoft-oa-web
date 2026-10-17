import { describe, expect, it } from 'vitest';
import { stringifyAvueOption } from './avueOption';
import { MAX_AVUE_OPTION_JSON_BYTES, formatSecurityWarnings, scanAvueOptionJsonSecurity } from './avueOptionSecurity';

/** 把函数型 option 序列化为带 __fn__ 标记的 JSON（与配置器保存路径一致） */
function toJson(option: Record<string, any>): string {
  return stringifyAvueOption(option);
}

describe('avueOptionSecurity 配置代码扫描', () => {
  it('正常配置（无 __fn__）零告警', () => {
    const json = toJson({ column: [{ prop: 'name', label: 'fetch 使用说明' }] });
    // 业务数据里出现 fetch 字样不应误报——只扫函数体
    expect(scanAvueOptionJsonSecurity(json)).toEqual([]);
  });

  it('合法函数体（纯计算）零告警', () => {
    const json = toJson({
      column: [{ prop: 'name', formatter: (row: any) => `${row.name}-fmt` }]
    });
    expect(scanAvueOptionJsonSecurity(json)).toEqual([]);
  });

  it('fetch / cookie / localStorage 等危险模式逐一名中', () => {
    const cases: Array<[string, (...args: any[]) => any, string]> = [
      [
        'fetch',
        () => {
          fetch('/api/x');
        },
        'fetch 网络请求'
      ],
      [
        'xhr',
        () => {
          const x = new XMLHttpRequest();
          return x;
        },
        'XMLHttpRequest 请求'
      ],
      ['cookie', () => document.cookie, '读取 document.cookie'],
      ['storage', () => localStorage.setItem('t', '1'), '读写 Web 存储'],
      // eval / new Function / __proto__ 在测试源码中被 eslint 禁用，且 vitest SSR 管线
      // 会改写 import()——这三类用源码文本载荷验证模式本身（扫描器是文本匹配器）
      ['eval', () => 'eval("1+1")', '动态代码执行'],
      ['newFn', () => 'new Function("a","return a")', '动态代码执行'],
      [
        'write',
        () => {
          document.write('<b>');
        },
        'document.write'
      ],
      [
        'innerHTML',
        () => {
          const el = { innerHTML: '' };
          el.innerHTML = '<img src=x onerror=alert(1)>';
          return el;
        },
        'innerHTML/outerHTML 写入'
      ],
      ['postMessage', () => parent.postMessage(1, '*'), 'postMessage 跨窗口通信'],
      ['open', () => window.open('http://evil.com'), 'window.open 开新窗口'],
      [
        'location',
        () => {
          location.href = 'http://evil.com';
        },
        'location 赋值跳转'
      ],
      ['proto', () => 'obj.__proto__', '原型链访问']
    ];
    for (const [name, fn, label] of cases) {
      const json = toJson({ rowClassName: fn });
      const warnings = scanAvueOptionJsonSecurity(json);
      const hit = warnings.some(w => w.label === label);
      expect(hit, `应命中: ${label}（用例: ${name}）`).toBe(true);
    }
  });

  it('动态 import 模式命中（源码文本载荷）', () => {
    // vitest 的 SSR 管线会把真实的 import(s) 改写为 __vite_ssr_dynamic_import__(s)，
    // 函数 toString 不再含 `import(`，故用源码文本载荷验证模式本身；
    // 生产构建（非 SSR）中动态 import 保持 import(...) 形态，扫描器可直接命中。
    const json = toJson({ rowClassName: () => 'import("/evil.js")' });
    const warnings = scanAvueOptionJsonSecurity(json);
    expect(warnings.some(w => w.label === '动态 import')).toBe(true);
  });

  it('告警带函数体摘录，便于人工定位', () => {
    const json = toJson({ rowClassName: () => document.cookie });
    const [w] = scanAvueOptionJsonSecurity(json);
    expect(w.kind).toBe('pattern');
    expect(w.excerpt).toContain('document.cookie');
  });

  it('空 / 非字符串输入安全返回空数组', () => {
    expect(scanAvueOptionJsonSecurity('')).toEqual([]);
    expect(scanAvueOptionJsonSecurity(null)).toEqual([]);
    expect(scanAvueOptionJsonSecurity(undefined)).toEqual([]);
  });

  it('体积超限产生 size 告警', () => {
    const big = toJson({ column: [{ prop: 'x', label: 'x'.repeat(MAX_AVUE_OPTION_JSON_BYTES) }] });
    const warnings = scanAvueOptionJsonSecurity(big);
    expect(warnings.some(w => w.kind === 'size')).toBe(true);
  });

  it('formatSecurityWarnings 汇总可读提示；零告警返回空串', () => {
    const json = toJson({ column: [{ prop: 'a', formatter: () => fetch('/x') }] });
    const text = formatSecurityWarnings(scanAvueOptionJsonSecurity(json), '导入的配置');
    expect(text).toContain('导入的配置');
    expect(text).toContain('fetch');
    expect(formatSecurityWarnings([], '导入的配置')).toBe('');
  });

  it('多个危险模式各自独立计数', () => {
    const json = toJson({
      a: () => fetch('/x'),
      b: () => document.cookie
    });
    const warnings = scanAvueOptionJsonSecurity(json);
    expect(warnings.length).toBeGreaterThanOrEqual(2);
  });
});
