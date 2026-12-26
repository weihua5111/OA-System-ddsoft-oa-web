/**
 * 登录页面设置 - 读写 composable
 *
 * 20260812-新建：封装登录页设置的读写逻辑。
 *
 * 【实现策略】：优先调用后端 API，失败时自动降级到 localStorage，保证离线可用。
 * 调用方（设置页、编辑器、登录页）代码无需改动。
 */

import { onBeforeUnmount, onMounted, ref } from 'vue';
import {
  fetchGetLoginSettings,
  fetchResetLoginSettings,
  fetchSaveLoginSettings
} from '@/service/api/system/login-settings';
// 20261029-chenweihua：请求层已就「连不上后台」弹过一条合并提示，本文件据此不再重复弹。
// 只引 shared.ts（无 store / 路由表依赖），不会把整站 API 拖进登录页的依赖图。
import { isBackendUnreachableNoticeActive } from '@/service/request/shared';
import { applyCustomLoginRoute } from '@/utils/auth/customLoginEntry';
import { localStorage } from '@/views/design/utils/storage';
import type { LoginSettings, LoginTemplateConfig, LoginTemplateId, LoginTemplateMeta } from '../types';

const STORAGE_KEY = 'login_page_settings_v1';
const STORAGE_EVENT_NAME = 'storage';

/** 模板元信息（设置页展示用） */
export const templateMetaList: LoginTemplateMeta[] = [
  { id: 'system', name: '系统当前版', description: '复刻当前系统登录页风格，左右分栏 + 浅色背景 + 波浪装饰' },
  { id: 'default', name: '经典版', description: '居中卡片 + 渐变背景，简约大方' },
  { id: 'feishu', name: '飞书风', description: '圆角窗口卡片 + 毛玻璃感，简约现代' },
  { id: 'modern', name: '现代分栏版', description: '左右分栏 + 玻璃质感卡片 + 主题色联动' },
  { id: 'darktech', name: '京东风格版', description: '白色背景 + 扫码/表单双栏 + 红色主题' },
  { id: 'minimal', name: '极简白色版', description: '纯白极简 + 细线留白 + 优雅质感' },
  { id: 'gradient', name: '渐变玻璃版', description: '彩色渐变 + 玻璃质感 + 活力动感' },
  {
    id: 'custom',
    name: '全自定义',
    description: '不使用内置模板，直接把未登录落地页指向你指定的任意站内路由'
  }
];

/**
 * 20261019-chenweihua：各模板共用的一套新字段默认值。
 * 表单标题/副标题、品牌标语、特性列表、输入框标签、第三方按钮文字、
 * 京东版扫码/tab 文案 —— 这些原来是各模板里写死的字符串，
 * 现统一进配置（见 types.ts 的整改说明）。
 *
 * 注意：「技术支持」入口**不在**这套可配置字段里，见 LICENSE 第 2 条与
 * templates/render-utils.ts 的 techSupportHtml()（硬编码，无入参）。
 */
function defaultTextsOfCommon(): Pick<
  LoginTemplateConfig,
  | 'logoText'
  | 'formTitle'
  | 'formSubtitle'
  | 'brandTagline'
  | 'heroDesc'
  | 'featureItems'
  | 'usernameLabel'
  | 'passwordLabel'
  | 'registerPrefix'
  | 'wechatText'
  | 'qqText'
  | 'weiboText'
  | 'helpText'
  | 'tabPasswordText'
  | 'tabSmsText'
  | 'qrTitle'
  | 'qrDesc'
  | 'qrTip'
  | 'qrImageUrl'
> {
  return {
    logoText: 'SOFT',
    formTitle: '登录到您的账户',
    formSubtitle: '，请输入您的账户信息',
    brandTagline: '高效协同 · 智能办公',
    heroDesc: '',
    featureItems: [],
    usernameLabel: '用户名',
    passwordLabel: '密码',
    registerPrefix: '还没有账号？',
    wechatText: '微信登录',
    qqText: 'QQ登录',
    weiboText: '微博登录',
    // 京东风格版专属字段：其余模板留空（没有对应展示位）
    helpText: '',
    tabPasswordText: '',
    tabSmsText: '',
    qrTitle: '',
    qrDesc: '',
    qrTip: '',
    qrImageUrl: ''
  };
}

/** 模板4（系统当前版）默认配置 */
function defaultConfigOfSystem(): LoginTemplateConfig {
  return {
    ...defaultConfigOfDefault(),
    templateId: 'system',
    welcomeText: '欢迎回来',
    loginButtonText: '登 录'
  };
}

/** 模板1（经典版）默认配置 */
function defaultConfigOfDefault(): LoginTemplateConfig {
  return {
    ...defaultTextsOfCommon(),
    templateId: 'default',
    logoUrl: '',
    logoLink: '/',
    systemName: '思软OA办公系统',
    systemNameLink: '/',
    backgroundImageUrl: '',
    illustrationUrl: '',
    welcomeText: '欢迎登录',
    usernamePlaceholder: '请输入用户名',
    passwordPlaceholder: '请输入密码',
    loginButtonText: '登 录',
    rememberMeText: '记住我',
    forgetPasswordText: '忘记密码？',
    forgetPasswordLink: '/reset-pwd',
    registerText: '注册账号',
    registerLink: '/register',
    thirdPartyTitle: '其他登录方式',
    wechatEnabled: true,
    wechatIcon: '',
    wechatLink: '#',
    qqEnabled: true,
    qqIcon: '',
    qqLink: '#',
    weiboEnabled: false,
    weiboIcon: '',
    weiboLink: '#',
    footerText: '© 2026 思软科技',
    footerLinks: [
      { text: '关于我们', link: '/about' },
      { text: '联系我们', link: '/contact' },
      { text: '帮助中心', link: '/help' }
    ],
    primaryColor: '',
    customRoute: ''
  };
}

/** 模板2（飞书风）默认配置 */
function defaultConfigOfFeishu(): LoginTemplateConfig {
  return {
    ...defaultConfigOfDefault(),
    templateId: 'feishu',
    welcomeText: '登录思软账号',
    loginButtonText: '登 录'
  };
}

/** 模板3（现代分栏版）默认配置 */
function defaultConfigOfModern(): LoginTemplateConfig {
  return {
    ...defaultConfigOfDefault(),
    templateId: 'modern',
    welcomeText: '欢迎回来',
    loginButtonText: '立即登录',
    // 该模板的表单副标题拼在系统名之后，品牌区有描述与特性列表
    logoText: 'S',
    formSubtitle: ' · 登录',
    usernameLabel: '账号',
    heroDesc: '高效协同 · 智能办公 · 安全可靠\n一站式企业数字化解决方案',
    featureItems: ['智能流程引擎', '多端协同办公', '企业级安全防护']
  };
}

/** 模板5（京东风格版）默认配置 */
function defaultConfigOfDarktech(): LoginTemplateConfig {
  return {
    ...defaultConfigOfDefault(),
    templateId: 'darktech',
    welcomeText: '欢迎回来',
    loginButtonText: '安全登录',
    primaryColor: '#e1251b',
    logoText: 'S',
    helpText: '登录页，快速建议',
    tabPasswordText: '密码登录',
    tabSmsText: '短信登录',
    // {systemName} 会在渲染时替换为系统名称，改系统名时扫码文案自动跟随
    qrTitle: '{systemName}APP扫码登录',
    qrDesc: '打开{systemName}APP，点击右上角扫一扫',
    qrTip: '请使用APP扫码登录'
  };
}

/** 模板6（极简白色版）默认配置 */
function defaultConfigOfMinimal(): LoginTemplateConfig {
  return {
    ...defaultConfigOfDefault(),
    templateId: 'minimal',
    welcomeText: '登录',
    loginButtonText: '继续登录',
    logoText: 'S',
    formSubtitle: '请输入您的账户信息继续',
    registerPrefix: '还没有账户？'
  };
}

/** 模板7（渐变玻璃版）默认配置 */
function defaultConfigOfGradient(): LoginTemplateConfig {
  return {
    ...defaultConfigOfDefault(),
    templateId: 'gradient',
    welcomeText: '欢迎回来',
    loginButtonText: '立即登录',
    primaryColor: '#7c3aed',
    logoText: 'S',
    formTitle: '欢迎登录',
    formSubtitle: '请输入您的账号信息',
    usernameLabel: '账号',
    heroDesc: '高效协同 · 智能办公 · 安全可靠\n一站式企业数字化解决方案',
    featureItems: ['智能流程引擎', '多端协同办公', '企业级安全防护']
  };
}

/** 模板8（全自定义）默认配置 */
function defaultConfigOfCustom(): LoginTemplateConfig {
  return {
    ...defaultConfigOfDefault(),
    templateId: 'custom',
    welcomeText: '欢迎登录',
    loginButtonText: '登 录',
    // 20261013-chenweihua：默认留空 —— 空值时守卫回退内置 /login，
    // 避免管理员刚切到「全自定义」还没填路由就把所有人锁在门外。
    customRoute: ''
  };
}

/** 获取指定模板的默认配置 */
export function getDefaultConfig(id: LoginTemplateId): LoginTemplateConfig {
  switch (id) {
    case 'system':
      return defaultConfigOfSystem();
    case 'default':
      return defaultConfigOfDefault();
    case 'feishu':
      return defaultConfigOfFeishu();
    case 'modern':
      return defaultConfigOfModern();
    case 'darktech':
      return defaultConfigOfDarktech();
    case 'minimal':
      return defaultConfigOfMinimal();
    case 'gradient':
      return defaultConfigOfGradient();
    case 'custom':
      return defaultConfigOfCustom();
    default:
      return defaultConfigOfSystem();
  }
}

/** 获取完整的默认设置（8 个模板都初始化，默认选中 system） */
function getDefaultSettings(): LoginSettings {
  return {
    activeTemplate: 'system',
    templates: {
      system: defaultConfigOfSystem(),
      default: defaultConfigOfDefault(),
      feishu: defaultConfigOfFeishu(),
      modern: defaultConfigOfModern(),
      darktech: defaultConfigOfDarktech(),
      minimal: defaultConfigOfMinimal(),
      gradient: defaultConfigOfGradient(),
      custom: defaultConfigOfCustom()
    }
  };
}

/**
 * 将任意来源的配置对象与默认值合并，保证字段完整。
 * 同时完成旧版 footerLink/footerLinkText → footerLinks 数组的迁移。
 */
function mergeWithDefaults(raw: any): LoginSettings {
  const defaults = getDefaultSettings();
  const migrateFooterLinks = (tpl: any): any => {
    if (tpl?.footerLinks === undefined && tpl?.footerLinkText) {
      tpl.footerLinks = [{ text: tpl.footerLinkText, link: tpl.footerLink || '#' }];
    }
    return tpl;
  };

  const result: LoginSettings = {
    activeTemplate: raw?.activeTemplate || defaults.activeTemplate,
    templates: {} as LoginSettings['templates']
  };

  for (const id of Object.keys(defaults.templates) as LoginTemplateId[]) {
    const stored = raw?.templates?.[id] || {};
    const def = defaults.templates[id];
    const merged: LoginTemplateConfig = {
      ...def,
      ...migrateFooterLinks(stored)
    };
    // 【许可强制标识 · LICENSE 第 2 条】
    // 「技术支持」入口已改为源码硬编码（见 templates/render-utils.ts 的 techSupportHtml()），
    // 这里主动剔除历史配置里可能残留的两个字段，确保配置数据流中不再携带任何可用于
    // 影响该标识的键——即便有人重新接上读取逻辑，也读不到值。
    delete merged.techSupportText;
    delete merged.techSupportLink;
    result.templates[id] = merged;
  }
  return result;
}

/**
 * 把当前设置里的自定义登录路由同步到守卫读取的模块缓存。
 *
 * 20261013-chenweihua：customLoginEntry 模块会缓存解析结果（避免每次导航重算），
 * 设置页保存后必须显式推一次，否则同一标签页里「保存 → 登出」仍会跳内置 /login。
 */
function syncCustomLoginEntryCache(s: LoginSettings): void {
  const route = s.activeTemplate === 'custom' ? (s.templates?.custom?.customRoute ?? '') : '';
  applyCustomLoginRoute(route);
}

/**
 * 登录页设置 composable
 *
 * 用法：
 *   const { settings, load, save, updateTemplateConfig, setActiveTemplate } = useLoginSettings();
 *   await load();                 // 初始化时读取（优先 API，降级 localStorage）
 *   settings.value.activeTemplate = 'modern';
 *   await save();                 // 显式保存（优先 API，降级 localStorage）
 */
/**
 * 20260818-优化：创建 settings 时立即从 localStorage 同步读取已保存的配置。
 * 这样 login/index.vue 在 setup 中同步调用 applyLoginConfig() 时，
 * 使用的就是用户已选中的模板，而非硬编码的默认模板（system），
 * 避免先渲染默认模板再切换为选中模板的视觉闪烁问题。
 */
const getInitialSettings = (): LoginSettings => {
  // design 版 storage.get 无泛型且返回 any，在调用边界断言为 LoginSettings | null
  const stored = localStorage.get(STORAGE_KEY) as LoginSettings | null;
  return stored && stored.templates ? mergeWithDefaults(stored) : getDefaultSettings();
};

export function useLoginSettings() {
  const settings = ref<LoginSettings>(getInitialSettings());

  /** 从后端 API 读取，失败降级 localStorage
   *  优化：先同步读取 localStorage（立即可用），再异步从 API 更新（后台同步）
   */
  async function load(): Promise<void> {
    // 1. 先同步读取 localStorage，立即返回（避免登录页白屏）
    const stored = localStorage.get(STORAGE_KEY) as LoginSettings | null;
    if (stored && stored.templates) {
      settings.value = mergeWithDefaults(stored);
    } else {
      settings.value = getDefaultSettings();
    }

    // 2. 异步从 API 读取最新配置（后台更新）
    try {
      const { data, error } = await fetchGetLoginSettings();
      if (!error && data?.templates) {
        settings.value = mergeWithDefaults(data);
        localStorage.set(STORAGE_KEY, settings.value);
      } else if (error && !isBackendUnreachableNoticeActive()) {
        // 20261009-chenweihua：后台连接失败必须让用户知道，否则会误以为看到的就是后台最新配置
        // 20261029-chenweihua：后端整体不可达时请求层已经弹过一条合并提示，这里再弹就是刷屏
        window.$message?.error('连接后台服务失败，登录页设置加载失败，当前显示本地缓存配置');
      }
    } catch {
      // 20261009-chenweihua：同上，网络异常/超时统一提示，不再静默
      if (!isBackendUnreachableNoticeActive()) {
        window.$message?.error('连接后台服务失败，登录页设置加载失败，当前显示本地缓存配置');
      }
    }
  }

  /** 保存到后端 API，失败降级 localStorage。
   *  保存成功（API 写入成功）返回 true，降级 localStorage 返回 false。
   */
  async function save(): Promise<boolean> {
    const dataToSave = JSON.parse(JSON.stringify(settings.value));
    try {
      const { error } = await fetchSaveLoginSettings(dataToSave);
      if (error) {
        throw error;
      }
      localStorage.set(STORAGE_KEY, dataToSave);
      syncCustomLoginEntryCache(dataToSave);
      return true;
    } catch (e) {
      // API 失败，降级 localStorage（保证离线可用但给出警告）
      localStorage.set(STORAGE_KEY, dataToSave);
      // 本地已生效，守卫立刻用上（否则同标签页登出还会先跳一次内置 /login）
      syncCustomLoginEntryCache(dataToSave);
      // 20261009-chenweihua：保存失败必须明确提示，不能无声降级造成「已保存到后台」的错觉
      window.$message?.error('保存到后台失败，已降级保存到本地（联网后需重新保存）');
      console.warn('[useLoginSettings] save failed to backend, fallback to localStorage', e);
      return false;
    }
  }

  /** 重置为默认设置（调用后端删除接口） */
  async function reset(): Promise<void> {
    try {
      await fetchResetLoginSettings();
    } catch {
      // 20261009-chenweihua：重置失败必须提示，不能静默造成「已重置」的错觉
      window.$message?.error('重置失败：连接后台服务失败');
    }
    settings.value = getDefaultSettings();
    localStorage.set(STORAGE_KEY, settings.value);
    syncCustomLoginEntryCache(settings.value);
  }

  /** 更新单个模板的配置 */
  function updateTemplateConfig(id: LoginTemplateId, config: LoginTemplateConfig): void {
    settings.value.templates[id] = config;
  }

  /** 设置当前选中的模板 */
  function setActiveTemplate(id: LoginTemplateId): void {
    settings.value.activeTemplate = id;
  }

  /** 重置指定模板为默认配置 */
  function resetTemplate(id: LoginTemplateId): void {
    settings.value.templates[id] = getDefaultConfig(id);
  }

  /**
   * 跨窗口 storage 事件：其他标签页/窗口保存后自动同步到当前窗口，实现"所见即所得"。
   * 仅在 API 不可用时（localStorage 模式）生效，作为双重保障。
   */
  function onStorageChange(e: StorageEvent): void {
    if (e.key === STORAGE_KEY && e.newValue && e.newValue !== e.oldValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed && parsed.templates) {
          settings.value = mergeWithDefaults(parsed);
        }
      } catch {
        /* ignore parse errors */
      }
    }
  }

  onMounted(() => {
    window.addEventListener(STORAGE_EVENT_NAME, onStorageChange);
  });
  onBeforeUnmount(() => {
    window.removeEventListener(STORAGE_EVENT_NAME, onStorageChange);
  });

  return {
    settings,
    templateMetaList,
    load,
    save,
    reset,
    updateTemplateConfig,
    setActiveTemplate,
    resetTemplate,
    getDefaultConfig
  };
}
