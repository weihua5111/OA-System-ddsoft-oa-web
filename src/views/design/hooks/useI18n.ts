/**
 * 20260428-修复：设计器国际化 hook
 * 直接使用主应用 vue-i18n 的 locale 状态，
 * Element Plus locale 使用同步单例，避免动态 import 时序问题。
 */
import { computed } from 'vue';
import { useI18n as i18n } from 'vue-i18n';
import { changeLocale } from '@/views/design/plugins/i18n';
import { DESIGN_LANG_EN, DESIGN_LANG_ZH, getElLocale } from '@/views/design/plugins/i18n/elLocale';

const useI18n = () => {
  const resolved = i18n();

  const locale = computed(() => {
    const l = resolved.locale?.value ?? resolved.locale ?? 'zh-CN';
    return l as string;
  });

  /**
   * Element Plus locale（同步获取，无时序问题）
   * 主应用 zh-CN → 设计器 zh → el_zh
   * 主应用 en-US → 设计器 en → el_en
   */
  const elLocale = computed(() => {
    const l = locale.value;
    if (l === 'en-US') return getElLocale(DESIGN_LANG_EN);
    return getElLocale(DESIGN_LANG_ZH);
  });

  /** 完整 messages（兼容主应用结构） */
  const messages = computed(() => {
    const all = resolved.messages?.value ?? resolved.messages ?? {};
    return (all[locale.value] ?? all) as Record<string, any>;
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { locale: _l, messages: _m, ...rest } = resolved as any;

  return {
    ...rest,
    changeLocale,
    locale,
    elLocale,
    messages
  };
};

export default useI18n;
