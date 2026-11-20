/**
 * app-admin 首屏加载顺序
 * 20261109-chenweihua：应用列表是主数据，却排在 8 个辅助下拉选项之后串行等待；
 * 用「选项接口永不返回」复现，保证列表不会跟着一起挂住。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { parse } from '@vue/compiler-sfc';
import { describe, expect, it, vi } from 'vitest';

// 按仓库根（vitest 运行的 cwd）解析，跨平台通用（不写死本机盘符）
const SFC_PATH = resolve(process.cwd(), 'src/views/_business/app-admin/index.vue');
const SCRIPT = parse(readFileSync(SFC_PATH, 'utf8')).descriptor.scriptSetup?.content ?? '';

/** 取 onMounted(...) 的实参（箭头函数）原文，不受回调体内部分号影响 */
function mountedCallback(): string {
  const start = SCRIPT.lastIndexOf('onMounted(');
  let depth = 0;
  let end = -1;
  for (let i = start + 'onMounted'.length; i < SCRIPT.length; i += 1) {
    if (SCRIPT[i] === '(') depth += 1;
    else if (SCRIPT[i] === ')') {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  return SCRIPT.slice(start + 'onMounted('.length, end).trim();
}

/** 在受控作用域里跑一遍挂载回调，观察三组加载函数的调用时机 */
async function runOnMounted(legacyOptions: () => Promise<unknown>) {
  const loadAppList = vi.fn();
  const loadGroupSelect = vi.fn().mockResolvedValue(undefined);
  const loadLegacyOptions = vi.fn(legacyOptions);
  const callback = runInNewContext(`(${mountedCallback()})`, {
    loadAppList,
    loadGroupSelect,
    loadLegacyOptions
  }) as () => unknown;
  callback();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  return { loadAppList, loadGroupSelect, loadLegacyOptions };
}

describe('app-admin 首屏加载顺序', () => {
  it('辅助选项接口挂起时，应用列表仍应立即发出', async () => {
    const { loadAppList } = await runOnMounted(() => new Promise(() => {}));
    expect(loadAppList).toHaveBeenCalledTimes(1);
  });

  it('三组数据互不等待，挂载即并发', async () => {
    const result = await runOnMounted(() => Promise.resolve());
    expect(result.loadAppList).toHaveBeenCalledTimes(1);
    expect(result.loadGroupSelect).toHaveBeenCalledTimes(1);
    expect(result.loadLegacyOptions).toHaveBeenCalledTimes(1);
  });

  it('挂载回调内不再用 await 串行等辅助数据', () => {
    expect(mountedCallback()).not.toMatch(/\bawait\b/);
  });
});
