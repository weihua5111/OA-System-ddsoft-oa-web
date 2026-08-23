import type { App } from 'vue';
import { createI18n } from 'vue-i18n';
import { localStg } from '@/utils/storage';

type MessageSchema = typeof import('./langs/zh-us').default;

const DEFAULT_LOCALE: App.I18n.LangType = 'zh-CN';

const i18n = createI18n({
  // 20260617-修复：locale 固定从 DEFAULT_LOCALE 启动，不要从 localStg 读取
  // 原因：localStg 持久化的 lang 可能因之前切换语言/用户切换/多设备同步等原因变成 en-US，
  // 会导致 createI18n 初始 locale = 'en-US'，影响 columns 等在 setup 阶段就求值的 $t 调用。
  // 实际生效的 locale 由 setupI18n() 内部根据 lang_user_set 标记决定。
  locale: DEFAULT_LOCALE,
  fallbackLocale: 'en-US',
  legacy: false,
  missingWarn: false,
  fallbackWarn: false
});

/** 已加载的语言包缓存 */
const loadedMessages: Partial<Record<App.I18n.LangType, MessageSchema>> = {};

/**
 * 20260424-性能优化：i18n 语言包动态懒加载
 * 启动时不再同步加载全部语言包，改为首次切换语言时按需加载
 * 减少首屏 bundle 体积约 300KB
 */
/**
 * 20260822-性能优化：移除 ?t=时间戳 的 cache-busting。
 * 原实现（20260617）每次启动都拼新的时间戳，导致浏览器对语言包 chunk 的缓存永远失效，
 * 每次刷新都要重新下载 ~246KB（zh + en）。实际上：
 *   - 生产构建的 chunk 文件名自带内容 hash，语言包内容变更时 hash 变化，缓存天然安全；
 *   - dev 环境语言包变更后 Vite 重启/HMR 即可生效，无需时间戳。
 * 同时改回静态可分析的 import 路径（不再需要 /* @vite-ignore *\/）。
 */
async function loadLocaleMessages(locale: App.I18n.LangType): Promise<MessageSchema> {
  const messagesMap: Record<string, () => Promise<{ default: MessageSchema }>> = {
    'zh-CN': () => import('./langs/zh-us'),
    'en-US': () => import('./langs/en-us')
  };

  const loader = messagesMap[locale];
  if (!loader) {
    throw new Error(`[i18n] Locale "${locale}" not supported`);
  }

  const module = await loader();
  loadedMessages[locale] = module.default;
  return module.default;
}

/**
 * 初始化 i18n（仅加载当前语言包，其余语言包按需懒加载）
 */
export async function setupI18n(app: App) {
  // 20260617-修复：默认 locale 优先使用 localStg 中的 lang，但仅当用户**显式**切换过语言时才使用
  // 原因：localStg 持久化的 lang 可能是过期的（如：账号切换残留、跨设备同步错位），
  // 会导致 columns 等在 setup 阶段就求值的 $t 拿到 en-us 文案。
  // 用 lang_user_set 标记区分"用户主动切换"和"残留值"。
  const userSetLang = localStg.get('lang_user_set') as App.I18n.LangType | undefined;
  const currentLocale: App.I18n.LangType = userSetLang || DEFAULT_LOCALE;
  const messages = await loadLocaleMessages(currentLocale);

  // 1. 设置 i18n 的 locale 和语言包
  i18n.global.locale.value = currentLocale;
  i18n.global.setLocaleMessage(currentLocale, messages);

  // 2. 预加载备用语言包（不阻塞主流程）
  const fallbackLocale = 'en-US';
  if (fallbackLocale !== currentLocale) {
    loadLocaleMessages(fallbackLocale).then(msg => {
      i18n.global.setLocaleMessage(fallbackLocale, msg);
    });
  }

  // 3. 安装 i18n 插件
  app.use(i18n);

  // 4. 延迟设置 appStore.locale，确保 store 已完全初始化
  // 注意：不在此处设置，改为由 appStore 自身从 localStorage 初始化
}

// 20260602-修复：使用 getter 函数而非直接调用，确保语言切换后 $t 自动更新
export function $t(key: string) {
  return i18n.global.t(key);
}

// 20260602-新增：默认导出 i18n 实例供 App.vue 使用
export default i18n;

/**
 * 切换语言（按需加载目标语言包）
 */
export async function setLocale(locale: App.I18n.LangType) {
  // 加载语言包（如果尚未加载）
  if (!loadedMessages[locale]) {
    await loadLocaleMessages(locale);
  }
  // 设置 locale message
  i18n.global.setLocaleMessage(locale, loadedMessages[locale]!);

  // 更新 i18n 的 locale
  i18n.global.locale.value = locale;

  // 20260617-修复：标记用户**显式**切换过语言，setupI18n 据此决定启动语言
  // 避免 localStg 残留 en-US 导致 columns 等在 setup 阶段拿错语言
  localStg.set('lang', locale);
  localStg.set('lang_user_set', locale);
}
