/**
 * Avue option 可逆序列化工具
 *
 * 20261003-chenweihua：配置器把 formatter / rowClassName / spanMethod 等函数编译进
 * generatedOption 后直接 JSON.stringify 入库——而 JSON.stringify 会静默丢弃函数键，
 * 导致运行时加载 optionJson 后这些函数配置全部消失，实例与配置时不一致。
 * 此工具把函数编码为 {__fn__: 函数体字符串} 标记保存，加载时再还原为函数；
 * 同时提供运行时列对象 -> 配置器编辑器对象的逆向转换，保证「保存什么、运行就是什么」，
 * 并消除 applyOptionToConfig 与 doImport 两条回填链路对 data/dicData 反向转换不一致的问题。
 */

import { compileStrict, fnSource } from './safeEvaluator';

/** 函数标记键：仅用于序列化协议，正常的 avue option 不会出现该键 */
const FN_KEY = '__fn__';

/**
 * 将函数体代码字符串还原为函数。
 *
 * 20261029-安全审计 L-10：求值面从裸 new Function 收口为受限求值引擎
 * （./safeEvaluator）——绝大多数配置（对行数据做判断/拼装）在解释器内完成，
 * 全程不触 eval；仅当配置运行期引用白名单外的浏览器能力（如自定义数据源列
 * 调 fetch）时惰性回退 new Function 并 console.warn 留审计痕迹。
 * 回退命中清零后即可移除 CSP script-src 的 unsafe-eval。
 * @param body 函数 toString 后的完整函数体字符串
 */
function reviveFn(body: string): any {
  // 20261112-chenweihua：编译失败不再回退 new Function（审计 M4）——optionJson 来自
  // 后端配置，裸 eval 等于配置写入者可在所有看表用户浏览器执行任意 JS。
  // 失败返回 undefined（该回调失效），不炸整条解析链路
  const fn = compileStrict(body, undefined, `avue 回调 ${body.slice(0, 40)}…`);
  if (fn) return fn;
  console.error('[avueOption] 配置函数超出受限求值引擎语法子集，已拒绝:', body.slice(0, 80));
  return undefined;
}

/**
 * 序列化 option：函数 -> {__fn__: 函数体}，其余值原样保留
 * 返回可直接存入 avue_config.option_json 的字符串
 */
export function stringifyAvueOption(option: Record<string, any>): string {
  return JSON.stringify(option, (_key, value) => {
    if (typeof value === 'function') {
      // 20261114-chenweihua：配置回调经受限引擎编译后是解释器闭包，toString() 是外壳而非用户代码，
      // 必须取 fnSource（编译时挂的源码旁路）——否则落库的是 "(...args) => restricted(...args)"，
      // 重载时既编译不回来，回填编辑器的代码框也是这段壳。
      return { [FN_KEY]: fnSource(value) };
    }
    return value;
  });
}

/**
 * 解析 optionJson：把 {__fn__: 函数体} 还原为函数
 * 普通数据（旧版本保存的、无函数标记的配置）原样返回，向后兼容
 */
export function parseAvueOption(json: string): any {
  return JSON.parse(json, (_key, value) => {
    if (value && typeof value === 'object' && typeof value[FN_KEY] === 'string') {
      return reviveFn(value[FN_KEY]);
    }
    return value;
  });
}

/**
 * 从函数 toString 提取函数体（不含 function 声明与花括号）
 * 用于把运行时已编译的函数还原成配置器的 formatterCode 等代码字段
 */
/** 配置器/avue 回调函数类型（formatter/rowClassName/spanMethod 等，参数各异） */
export type AvueFn = (...args: any[]) => any;

export function fnToCode(fn: AvueFn): string {
  // 20261114-chenweihua：同 stringify——取源码旁路而不是解释器外壳，否则回填进代码框的是壳
  const text = fnSource(fn);
  const matched = text.match(/^[^{]*\{([\s\S]*)\}$/);
  return matched ? matched[1].trim() : text;
}

/**
 * 运行时列对象 -> 配置器列对象（逆向转换）
 * - 函数字段还原为对应 Code 字符串（formatter/displayAs/dicFormatter）
 * - rules 数组还原为 rulesCode（makeFn 执行后返回的数组，功能等价）
 * - dicData 数组还原为 'label,value\n' 文本
 * - data 对象还原为 uploadData JSON 字符串
 * - bind/props/dicQuery/dicHeaders/headers/oss/qiniu/ali 对象还原为 JSON 字符串
 */
export function runtimeColumnToEditor(col: Record<string, any>): Record<string, any> {
  const c: Record<string, any> = { ...col };
  // 函数 -> 代码字段
  if (typeof c.formatter === 'function') {
    c.formatterCode = fnToCode(c.formatter);
    delete c.formatter;
  }
  if (typeof c.displayAs === 'function') {
    c.displayAsCode = fnToCode(c.displayAs);
    delete c.displayAs;
  }
  if (typeof c.dicFormatter === 'function') {
    c.dicFormatterCode = fnToCode(c.dicFormatter);
    delete c.dicFormatter;
  }
  // rules 数组 -> rulesCode（等价还原，重新保存后行为不变）
  if (Array.isArray(c.rules)) {
    c.rulesCode = `return ${JSON.stringify(c.rules)}`;
    delete c.rules;
  }
  // dicData 数组 -> 文本
  if (Array.isArray(c.dicData)) {
    c.dicData = c.dicData.map((d: any) => `${d.label},${d.value}`).join('\n');
  }
  // 上传附加数据：运行时 data -> 配置器 uploadData
  if (c.data !== undefined && c.data !== null) {
    c.uploadData = JSON.stringify(c.data);
    delete c.data;
  }
  // 对象型 JSON 字段 -> 字符串（编辑器 textarea 展示与再编辑）
  for (const key of ['bind', 'props', 'dicQuery', 'dicHeaders', 'headers', 'oss', 'qiniu', 'ali']) {
    if (c[key] && typeof c[key] === 'object') {
      c[key] = JSON.stringify(c[key]);
    }
  }
  return c;
}

/**
 * 运行时全局 option -> 配置器 globalConfig 字段
 * 补齐 applyOptionToConfig 仅按同名键回填时遗漏的复合键与函数字段：
 * defaultSort/treeProps/canvasOption 拆分、dicData 数组 -> globalDicData JSON、
 * rowClassName 等函数 -> 对应 Code 字段
 */
export function runtimeGlobalsToEditor(opt: Record<string, any>, g: Record<string, any>) {
  // column 由调用方单独回填，跳过键
  for (const key of Object.keys(opt).filter(k => k !== 'column')) {
    if (key in g) g[key] = opt[key];
  }
  // 复合键拆分回填
  if (opt.defaultSort && typeof opt.defaultSort === 'object') {
    g.defaultSortProp = opt.defaultSort.prop ?? '';
    g.defaultSortOrder = opt.defaultSort.order ?? '';
  }
  if (opt.treeProps && typeof opt.treeProps === 'object') {
    g.treePropsChildren = opt.treeProps.children ?? 'children';
    g.treePropsHasChildren = opt.treeProps.hasChildren ?? 'hasChildren';
  }
  if (opt.canvasOption && typeof opt.canvasOption === 'object') {
    g.canvasText = opt.canvasOption.text ?? '';
    g.canvasOpacity = opt.canvasOption.opacity ?? 0.2;
  }
  if (Array.isArray(opt.dicData)) {
    g.globalDicData = JSON.stringify(opt.dicData);
  }
  // 函数字段还原为代码
  const fnMap: Record<string, string> = {
    rowClassName: 'rowClassNameCode',
    cellClassName: 'cellClassNameCode',
    beforeOpen: 'beforeOpenCode',
    beforeClose: 'beforeCloseCode',
    spanMethod: 'spanMethodCode',
    summaryMethod: 'summaryMethodCode'
  };
  for (const [optKey, gKey] of Object.entries(fnMap)) {
    if (typeof opt[optKey] === 'function') {
      g[gKey] = fnToCode(opt[optKey]);
    }
  }
}
