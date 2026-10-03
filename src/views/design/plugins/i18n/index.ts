/*
 * @Author: June 1601745371@qq.com
 * @Date: 2024-03-08 10:20:49
 * @LastEditors: June 1601745371@qq.com
 * @LastEditTime: 2024-03-11 11:59:37
 * @FilePath: \github\yft-design\src\plugins\locale\index.ts
 * @Description: 这是默认设置,请设置`customMade`, 打开koroFileHeader查看配置 进行设置: https://github.com/OBKoro1/koro1/FileHeader/wiki/%E9%85%8D%E7%BD%AE
 */
import type { App } from 'vue';
import { LANG } from '@/views/design/configs/key';
import { getLocal, setLocal } from '@/views/design/utils/local';
import { $t, setLocale } from '@/locales';

export { $t };

/**
 * 20260328-修复：不再构建独立 i18n 实例，直接复用主应用 i18n。
 * 原设想：
 *   主应用 setupI18n(app) → app.use(mainI18n) → $t 指向 mainI18n
 *   设计器 setupI18n(app) → app.use(designerI18n) → $t 指向 designerI18n
 *   designerI18n 的 locale 是 'zh'，与 mainI18n 的 'zh-CN' 不一致，key 找不到。
 * 现设想：
 *   直接使用主应用 $t（已涵盖 zh-CN/en-US 所有翻译），设计器 locale 紧随主应用。
 */
export const setupI18n = async (_app: App) => {
  // 主应用 locale 已是 'zh-CN'，直接使用即可。
};

export const changeLocale = async (locale: string) => {
  // CACHE_LANG 用简写（'en'/'zh'），以便 getLocalLang 读取。
  setLocal(LANG, locale);
  // 主应用用完整格式（'en-US'/'zh-CN'），以便 mainApp localStg 读取。
  await setLocale(locale === 'en' ? 'en-US' : 'zh-CN');
};

export const i18nObj = async () => null;
