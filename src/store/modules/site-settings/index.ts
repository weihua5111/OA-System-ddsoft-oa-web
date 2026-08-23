/**
 * 站点设置 store - 全局响应式配置
 *
 * 20260821-重构：数据通过后端 API 持久化（权威源），
 * 同时写入 localStorage（key: site_settings_v1）作为 index.html 内联脚本的加载屏缓存。
 * 初始化：首次加载时尝试从后端拉取，拉取失败时使用默认值。
 * 保存：修改即时保存到后端并应用到 DOM，同时更新 localStorage 为下次刷新做准备。
 */

import { ref } from 'vue';
import { defineStore } from 'pinia';
import { SetupStoreId } from '@/enum';
import {
  applySiteSettingsDom,
  getSiteSettings,
  saveSiteSettingsToLocal,
  DEFAULTS
} from '@/utils/site-settings';
import { fetchUserConfig, saveUserConfig, ConfigType } from '@/service/api/system/user-config';

/** 站点配置的 JSON 结构 */
interface SiteConfigData {
  title: string;
  loadingText: string;
  logoUrl: string;
}

export const useSiteSettingsStore = defineStore(SetupStoreId.SiteSettings, () => {
  const init = getSiteSettings();
  const title = ref(init.title);
  const loadingText = ref(init.loadingText);
  const logoUrl = ref(init.logoUrl);

  /** 是否已从后端加载过（避免重复加载） */
  let loaded = false;

  /** 将当前状态持久化到后端，并即时应用到浏览器标题 / Loading 屏文字 */
  async function persist() {
    const data: SiteConfigData = { title: title.value, loadingText: loadingText.value, logoUrl: logoUrl.value };
    // 先同步到 DOM 和 localStorage（index.html 内联脚本在下次刷新时读取）
    applySiteSettingsDom(data);
    saveSiteSettingsToLocal(data);
    try {
      await saveUserConfig(ConfigType.SITE, JSON.stringify(data));
      window.$message?.success('设置已保存');
    } catch {
      window.$message?.error('设置保存失败');
    }
  }

  /**
   * 从后端加载站点设置。
   *
   * 注意：App.vue 的 onMounted 中调用时，用户可能尚未登录（401），
   * 此时 loaded 已在函数开头设为 true，导致后续不再重试。
   * 修复：catch 中重置 loaded = false，配合 App.vue 的 watch(isLogin) 机制自动重试。
   */
  async function loadFromServer() {
    if (loaded) {
      return;
    }
    loaded = true;
    let json = '';
    try {
      json = await fetchUserConfig(ConfigType.SITE);
      if (json) {
        const data = JSON.parse(json) as SiteConfigData;
        // 注意：直接赋值而非 if(data.xxx) 判断，因为空字符串（如 logoUrl:""）是合法值
        title.value = data.title || DEFAULTS.title;
        loadingText.value = data.loadingText || DEFAULTS.loadingText;
        logoUrl.value = data.logoUrl || DEFAULTS.logoUrl;
        applySiteSettingsDom({ title: title.value, loadingText: loadingText.value, logoUrl: logoUrl.value });
        // 同步到 localStorage，下次刷新时 index.html 内联脚本可直接读取，无需等待后端
        saveSiteSettingsToLocal({ title: title.value, loadingText: loadingText.value, logoUrl: logoUrl.value });
      }
    } catch {
      // 加载失败（如未登录），重置 loaded 标志，允许后续重试
      loaded = false;
    }
  }

  /** 设置系统标题 */
  function setTitle(value: string) {
    title.value = value;
    persist();
  }

  /** 设置刷新/加载页文字 */
  function setLoadingText(value: string) {
    loadingText.value = value;
    persist();
  }

  /** 设置系统 Logo 图片地址 */
  function setLogoUrl(value: string) {
    logoUrl.value = value;
    persist();
  }

  /** 初始化加载（供外部调用，如 App.vue 挂载后） */
  function initLoad() {
    loadFromServer();
  }

  return {
    title,
    loadingText,
    logoUrl,
    setTitle,
    setLoadingText,
    setLogoUrl,
    initLoad
  };
});