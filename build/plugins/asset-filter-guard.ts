import type { Plugin, ResolvedConfig } from 'vite';

/**
 * 兜底修正 vite 核心插件 `vite:asset-import-meta-url` 的 transform 预过滤正则。
 *
 * 【问题现象】
 *   dev 偶发（且会连续复现）：
 *     Pre-transform error: Maximum call stack size exceeded
 *         at .../vite/dist/node/chunks/config.js:28583   ← pattern.test(code)
 *         at .../vite/dist/node/chunks/config.js:28593   ← include?.some(...)
 *         at EnvironmentPluginContainer.transform (.../config.js:29033)
 *         at async loadAndTransform (.../config.js:22914)
 *   报错的 `pattern` 就是该插件声明的 `transform.filter.code`：
 *     /new\s+URL.+import\.meta\.url/s
 *
 * 【为什么会炸】
 *   `.+` 带 `s`（dotAll）修饰符：只要模块里出现过 `new URL`，而 `import.meta.url`
 *   在其后不存在（或相距极远），V8 就得对整段代码做「逐字符吞入 + 回溯」来确认失败。
 *   实测该正则的耗时随 `new URL` 出现次数 × 模块长度呈平方级增长：
 *     7.7MB、4000 处 `new URL` 的输入 → 单次 test 18.7s；
 *   回溯栈记录到上限时，V8 抛出的正是 RangeError: Maximum call stack size exceeded。
 *   注意这只是个**性能预过滤**（少做一次昂贵的 stripLiteral），它匹配到的内容
 *   与「是否需要改写」没有因果关系：真正判定由插件 handler 自己的精确正则负责。
 *
 * 【修正方式】
 *   把这个预过滤条件放宽成等价的必要条件 `/new\s+URL/`（线性扫描、无 `.+` 回溯），
 *   语义上只会「多做无用判断」、不会漏掉任何需要改写的模块：
 *     · 原正则成立 ⟹ 必然存在 `new URL` ⟹ 新过滤放行；
 *     · 新过滤放行但代码里没有 `xxx, import.meta.url` 形式时，handler 内部的
 *       `\bnew\s+URL\s*\(([^)]+)\)\s*,\s*import\.meta\.url` 匹配不到，直接返回 null，
 *       模块内容不变。
 *   与上游对同类问题的处理一致（同版本 vite 的 `vite:import-analysis` 已经把
 *   code 过滤改成字符串数组，正是为了绕开这类正则）。
 *
 * 【为什么不直接改 node_modules / 升 vite】
 *   这是 vite 7.3.7 的实现细节，升级不保证修掉；改 node_modules 会被重装冲掉。
 *   插件在 `configResolved` 阶段（首个 transform 之前、filter 结果被 WeakMap 缓存之前）
 *   原地替换该字段，零侵入、可随 vite 版本自动降级为「找不到就不处理」。
 */
const TARGET_PLUGIN = 'vite:asset-import-meta-url';

/** 线性、无回溯的等价必要条件 */
const SAFE_CODE_FILTER = /new\s+URL/;

/**
 * 遍历本次解析到的所有插件实例（顶层列表 + 各 environment 的列表，按对象身份去重），
 * 把目标插件的 code 过滤换掉。环境对象在不同 vite 小版本里可能缺失，全部做了防御。
 */
function patchAssetImportMetaUrlFilter(config: ResolvedConfig) {
  const patched = new Set<Plugin>();
  const lists: (readonly Plugin[] | undefined)[] = [config.plugins];
  const environments = (config as any).environments;
  if (environments) {
    for (const env of Object.values(environments) as any[]) {
      if (Array.isArray(env?.plugins)) lists.push(env.plugins);
    }
  }

  for (const list of lists) {
    (list ?? []).forEach(plugin => {
      if (plugin.name !== TARGET_PLUGIN || patched.has(plugin)) return;
      patched.add(plugin);
      // transform 允许写成 { filter, handler } 对象形式，vite 内部按此读取 filter
      const hook = plugin.transform as any;
      if (!hook || typeof hook !== 'object' || !(hook.filter?.code instanceof RegExp)) return;
      hook.filter.code = SAFE_CODE_FILTER;
    });
  }
}

export function setupAssetFilterGuardPlugin(): Plugin {
  return {
    name: 'oa:asset-filter-guard',
    // 在所有插件的 configResolved 之后再生效，确保拿到的就是最终插件实例
    enforce: 'post',
    configResolved(config) {
      patchAssetImportMetaUrlFilter(config);
    }
  };
}
