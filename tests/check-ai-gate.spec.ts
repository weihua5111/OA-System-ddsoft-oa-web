/**
 * 20261013-chenweihua：AI 产出门禁的自检单测（规范 §6.1 门禁矩阵）。
 *
 * 只测纯规则函数，不碰 git / 文件系统 —— 门禁本身要是不可测的，它就没人能保证有效。
 * 被测对象：scripts/check-ai-gate.ts
 */

import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import {
  checkAddedLines,
  checkDiff,
  checkNewVueFiles,
  extractAddedLines,
  extractNewFiles
} from '../scripts/check-ai-gate';

describe('extractAddedLines', () => {
  it('只取新增行，丢弃删除行与上下文行', () => {
    const diff = ['@@ -1,3 +1,4 @@', ' const a = 1', '-const b = 2', '+const b = 3', '+const c = 4'].join('\n');
    expect(extractAddedLines(diff)).toEqual(['const b = 3', 'const c = 4']);
  });

  it('丢弃 +++ 文件头行，避免把路径当代码扫', () => {
    const diff = ['+++ b/src/a.ts', '+const a = 1'].join('\n');
    expect(extractAddedLines(diff)).toEqual(['const a = 1']);
  });
});

describe('extractNewFiles', () => {
  it('识别新增文件（--- /dev/null 后跟 +++ b/路径）', () => {
    const diff = [
      '--- /dev/null',
      '+++ b/src/a/New.vue',
      '+<template />',
      '--- a/src/b/Old.ts',
      '+++ b/src/b/Old.ts',
      '+const a = 1'
    ].join('\n');
    expect(extractNewFiles(diff)).toEqual(['src/a/New.vue']);
  });

  it('无新增文件时返回空数组', () => {
    const diff = ['--- a/src/b/Old.ts', '+++ b/src/b/Old.ts', '+const a = 1'].join('\n');
    expect(extractNewFiles(diff)).toEqual([]);
  });
});

describe('checkAddedLines', () => {
  it('干净代码无问题', () => {
    expect(checkAddedLines(['const a = 1', 'export function f() { return a }'])).toEqual([]);
  });

  it.each([
    ['it.skip', "it.skip('x', () => {})"],
    ['describe.skip', "describe.skip('x', () => {})"],
    ['test.todo', "test.todo('x')"],
    ['xit', "xit('x', () => {})"],
    ['it.only', "it.only('x', () => {})"],
    ['恒真假断言', 'expect(true).toBe(true)'],
    ['--no-verify', 'git commit --no-verify'],
    ['@ts-expect-error', '// @ts-expect-error']
  ])('拦截禁用手段：%s', (_name, line) => {
    expect(checkAddedLines([line]).length).toBeGreaterThan(0);
  });

  it.each([
    ['TODO', '// TODO 待补'],
    ['FIXME', '// FIXME'],
    ['临时方案', '// 临时方案'],
    ['先这样', '// 先这样']
  ])('拦截占位代码：%s', (_name, line) => {
    expect(checkAddedLines([line]).length).toBeGreaterThan(0);
  });

  // 20261225-chenweihua：状态枚举里的 TODO 是业务字面量，不是占位注释，不能误拦
  it('不误伤业务状态枚举字符串中的 TODO', () => {
    expect(
      checkAddedLines([
        '\'按后端状态机把任务移动到目标状态，参数：{"status":"DRAFT|TODO|DOING|DONE"}\'',
        "const allowedStatuses: TaskStatus[] = ['DRAFT', 'TODO', 'DOING', 'DONE'];"
      ])
    ).toEqual([]);
  });

  it('拦截新增的 console.log', () => {
    expect(checkAddedLines(["console.log('x')"]).length).toBeGreaterThan(0);
  });

  it('不误伤 log 相关的正常标识符', () => {
    expect(checkAddedLines(['logger.log(msg)', 'const log = createLog()', 'logLevel.value = 1'])).toEqual([]);
  });

  it('报出命中的行号，便于定位', () => {
    const problems = checkAddedLines(['const a = 1', "it.skip('x')"]);
    expect(problems[0]).toContain('第 2 行');
  });
});

describe('checkNewVueFiles', () => {
  it('新增 .vue 超 500 行即拦截', () => {
    expect(checkNewVueFiles([{ path: 'src/a/Big.vue', lines: 501 }])).toEqual([
      '[行数超限] 新增 src/a/Big.vue 共 501 行 > 500（规范 §2.2）'
    ]);
  });

  it('新增 .vue 恰好 500 行放行', () => {
    expect(checkNewVueFiles([{ path: 'src/a/Ok.vue', lines: 500 }])).toEqual([]);
  });

  it('非 .vue 新增文件不受行数约束', () => {
    expect(checkNewVueFiles([{ path: 'src/a/big.ts', lines: 5000 }])).toEqual([]);
  });
});

describe('checkDiff（按文件分流）', () => {
  it('markdown 里引用禁用词不拦截 —— 规范文档本身就要列出禁用清单', () => {
    // 20261013-chenweihua：门禁首版把 docs/ 下的规范文档判成违规，
    // 而那份文档 §1.6 的内容恰恰就是「it.skip( / expect(true).toBe(true) / --no-verify」的清单。
    // 逼出 `--no-verify` 绕过比漏检一次更糟，所以按文件类型分流而不是靠人记。
    const diff = [
      '--- a/docs/20261006-项目编码规范-定制版.md',
      '+++ b/docs/20261006-项目编码规范-定制版.md',
      '+it.skip(  describe.skip(  test.todo(  xit(  it.only(  // 交付前必须删除',
      '+expect(true).toBe(true)',
      '+@ts-expect-error        git commit --no-verify',
      '+TODO  FIXME  临时方案  先这样  待补充实现'
    ].join('\n');
    expect(checkDiff(diff)).toEqual([]);
  });

  it('同文件里的 .ts 改动仍然照常拦截', () => {
    const diff = ['--- a/src/a.ts', '+++ b/src/a.ts', "+it.skip('x', () => {})"].join('\n');
    expect(checkDiff(diff).length).toBe(1);
  });

  it('报错带上文件名，便于定位是哪个文件违规', () => {
    const diff = ['--- a/src/bad.ts', '+++ b/src/bad.ts', '+// FIXME 待修'].join('\n');
    expect(checkDiff(diff)[0]).toContain('src/bad.ts');
  });
});

describe('门禁自身的可获得性（防静默失效）', () => {
  // 20261013-chenweihua：.gitignore 曾整条忽略 scripts/，而 check-ai-gate.ts 就在其下 ——
  // 不 git add -f 就提交不进去，提交进去了队友也拉不到（门禁对所有人静默消失，
  // 正是 §6.2 点名的失效方式）。
  //
  // 必须用 --no-index：文件一旦入库，git check-ignore 对它就不再报规则（只认索引），
  // 于是「规则被改回忽略」这种回归会静默通过 —— 本测试第一版就栽在这，
  // 变异自检时撤掉豁免仍然全绿才发现。--no-index 只看 .gitignore 规则本身。
  const IGNORED = /:scripts(\/\*)?\s/; // 命中「整条忽略 scripts」或「scripts/*」

  function ruleFor(file: string): string {
    return execSync(`git check-ignore --no-index -v ${file} || echo NOT_IGNORED`, {
      encoding: 'utf8',
      cwd: resolve(__dirname, '..')
    }).trim();
  }

  it('门禁脚本不得被 .gitignore 忽略', () => {
    const rule = ruleFor('scripts/check-ai-gate.ts');
    expect(rule === 'NOT_IGNORED' || !IGNORED.test(rule), `check-ai-gate.ts 被整条忽略：${rule}`).toBe(true);
  });

  it('其余门禁脚本同样不得被忽略', () => {
    for (const f of ['scripts/lint-staged.sh', 'scripts/check-sfc-syntax.mjs', 'scripts/check-type-baseline.mjs']) {
      const rule = ruleFor(f);
      expect(rule === 'NOT_IGNORED' || !IGNORED.test(rule), `${f} 被整条忽略：${rule}`).toBe(true);
    }
  });

  it('一次性排查脚本仍须保持忽略，避免排查残留入库', () => {
    // 反向约束：不能为了放行门禁把 scripts/ 整个放开
    expect(IGNORED.test(ruleFor('scripts/_a.cjs'))).toBe(true);
  });
});
