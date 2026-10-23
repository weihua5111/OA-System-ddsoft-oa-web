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
  // 读取 localStorage 中的语言设置，与 appStore.locale 使用同一来源（lang）确保一致
  const storedLang = localStg.get('lang') as App.I18n.LangType | undefined;
  const userSetLang = localStg.get('lang_user_set') as App.I18n.LangType | undefined;

  // 始终加载默认语言包（zh-CN），确保 appStore locale watch 触发后消息可用
  // 修复：原实现仅加载 userSetLang 对应语言包，当 lang ≠ lang_user_set 时，
  // appStore 设置的 locale 无对应消息包，导致 $t 返回原始 key（面包屑显示 route.xxx）
  const defaultMessages = await loadLocaleMessages(DEFAULT_LOCALE);
  i18n.global.setLocaleMessage(DEFAULT_LOCALE, defaultMessages);

  // 初始 locale：优先使用 storedLang（与 appStore 一致），其次 userSetLang
  const currentLocale: App.I18n.LangType = storedLang || userSetLang || DEFAULT_LOCALE;

  // 若当前 locale 与默认不同，额外加载当前 locale 的语言包
  if (currentLocale !== DEFAULT_LOCALE) {
    const messages = await loadLocaleMessages(currentLocale);
    i18n.global.setLocaleMessage(currentLocale, messages);
  }

  i18n.global.locale.value = currentLocale;

  // 预加载备用语言包（不阻塞主流程）
  const fallbackLocale = 'en-US';
  if (fallbackLocale !== DEFAULT_LOCALE && fallbackLocale !== currentLocale) {
    loadLocaleMessages(fallbackLocale).then(msg => {
      i18n.global.setLocaleMessage(fallbackLocale, msg);
    });
  }

  app.use(i18n);
}

// 20260602-修复：使用 getter 函数而非直接调用，确保语言切换后 $t 自动更新
// values 必须透传给 t()：命名插值（如 calendar.viewModeTitle 的 {mode} / {key}）由调用方提供，
// 只转发 key 会让占位符原样吐出（tooltip 显示 "{mode}视图 ({key})"）。
export function $t(key: string, values?: Record<string, unknown>) {
  return values ? i18n.global.t(key, values) : i18n.global.t(key);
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
