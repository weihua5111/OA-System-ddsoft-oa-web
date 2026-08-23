/**
 * Element Plus 国际化 locale 单例
 * 在主应用 setupI18n 之后自动注入 zh-CN/en-US 两种 locale，
 * 解决动态 import() 可能在设计器组件首次渲染时尚未完成的问题。
 */
import el_zh from 'element-plus/dist/locale/zh-cn.mjs';
import el_en from 'element-plus/dist/locale/en.mjs';
import type { ElLocale } from 'element-plus/es/locale';

export type DesignLang = 'zh' | 'en';

/** 设计器内部使用的简写 locale */
export const DESIGN_LANG_ZH: DesignLang = 'zh';
export const DESIGN_LANG_EN: DesignLang = 'en';

/** Element Plus locale 映射（简写 key） */
export const elLocaleMap: Record<DesignLang, ElLocale> = {
  zh: el_zh,
  en: el_en
};

/**
 * 获取当前设计器 locale 对应的 Element Plus locale
 * @param lang 设计器内部简写语言：'zh' | 'en'
 */
export function getElLocale(lang: DesignLang): ElLocale {
  return elLocaleMap[lang] ?? el_zh;
}
