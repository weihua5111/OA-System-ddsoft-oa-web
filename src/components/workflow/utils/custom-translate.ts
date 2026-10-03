/**
 * 自定义翻译函数
 * bpmn-js/diagram-js 期望 translate 是一个函数，直接作为服务注入
 * 使用 ['value', 函数] 格式
 */

/** 翻译字典 */
const translations: Record<string, string> = {};

/**
 * 执行翻译
 */
function doTranslate(template: string, replacements?: Record<string, string>): string {
  if (!replacements) {
    return translations[template] || template;
  }
  return template.replace(/{([^}]+)}/g, (_, key) => {
    const str = translations[replacements[key]];
    if (str !== null && str !== undefined) {
      return str;
    }
    return `{${key}}`;
  });
}

/**
 * 翻译函数
 * 签名必须与 diagram-js 默认 translate 函数一致
 */
function translate(template: string, replacements?: Record<string, string>): string {
  return doTranslate(template, replacements);
}

/**
 * 自定义翻译模块
 * 使用 ['value', 函数] 格式，直接提供一个函数作为服务
 */
export default {
  translate: ['value', translate]
};

/**
 * 获取所有翻译
 */
export function getTranslations(): Record<string, string> {
  return { ...translations };
}

/**
 * 添加或更新翻译
 */
export function addTranslations(newTranslations: Record<string, string>): void {
  Object.assign(translations, newTranslations);
}

/** addTranslations 的别名 */
export const add = addTranslations;

/**
 * 获取特定翻译
 */
export function t(key: string): string {
  return translations[key] || key;
}
