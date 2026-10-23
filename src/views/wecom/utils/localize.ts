/**
 * 深本地化工具：把静态数据里的 { zh, en } 语言对按当前界面语言解析为字符串。
 * 用于 wecom 演示数据——中文界面渲染中文值、英文界面渲染英文值，切换语言即时生效。
 */

/** 界面语言（与 vue-i18n 的 zh-CN / en-US 对应） */
export type Lang = 'zh' | 'en';

/** 语言对：同一条展示文案的中英文两个版本 */
export type LangPair = { zh: string; en: string };

/** 判断一个值是否为 { zh, en } 语言对 */
export function isLangPair(v: unknown): v is LangPair {
  return (
    Boolean(v) &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    Object.keys(v as object).length === 2 &&
    typeof (v as any).zh === 'string' &&
    typeof (v as any).en === 'string'
  );
}

/**
 * 把类型 T 中「纯 string」字段放宽为 string | LangPair（字面量联合类型原样保留，
 * 避免把 'male' / 'approval' 这类用于代码比较的判别字段也误包成语言对）。
 * 数组与嵌套对象递归处理，可选属性保持可选。
 */
export type Localized<T> = T extends string
  ? string extends T
    ? LangPair | string
    : T
  : T extends (infer U)[]
    ? Localized<U>[]
    : T extends object
      ? { [K in keyof T]: Localized<T[K]> }
      : T;

/** localizeDeep 的返回类型：LangPair 还原为 string，其余结构与原类型一致 */
export type Resolved<T> = T extends LangPair
  ? string
  : T extends (infer U)[]
    ? Resolved<U>[]
    : T extends object
      ? { [K in keyof T]: Resolved<T[K]> }
      : T;

/**
 * 递归本地化：遇到 { zh, en } 语言对则按 lang 取对应字符串；
 * 数组逐项映射、普通对象逐键递归、其余值（数字/颜色/布尔等）原样返回。
 */
export function localizeDeep<T>(value: T, lang: Lang): Resolved<T> {
  if (isLangPair(value)) return value[lang] as Resolved<T>;
  if (Array.isArray(value)) return value.map(item => localizeDeep(item, lang)) as Resolved<T>;
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      result[k] = localizeDeep(v, lang);
    }
    return result as Resolved<T>;
  }
  return value as Resolved<T>;
}
