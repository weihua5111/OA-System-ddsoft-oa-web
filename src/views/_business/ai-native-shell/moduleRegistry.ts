import type { ModuleAiNativeConfig } from './moduleEntry';
import { calendarAiNativeConfig } from './modules/calendar';
import { dataqueryAiNativeConfig } from './modules/dataquery';
import { filemanagerAiNativeConfig } from './modules/filemanager';
import { helpDocsAiNativeConfig } from './modules/helpDocs';
import { infoPortalAiNativeConfig } from './modules/infoPortal';
import { okrAiNativeConfig } from './modules/okr';

/**
 * 六个业务模块的 AI 原生入口配置聚合（20261226-chenweihua）：
 * 集中在基础布局按当前路由前缀匹配挂载，避免改动六个超大经典页面模板；
 * 每个模块的语义意图、入参和回退路由只在这里登记一次。
 */
export const MODULE_AI_NATIVE_CONFIGS: readonly ModuleAiNativeConfig[] = [
  filemanagerAiNativeConfig,
  helpDocsAiNativeConfig,
  infoPortalAiNativeConfig,
  calendarAiNativeConfig,
  dataqueryAiNativeConfig,
  okrAiNativeConfig
];

export function getModuleAiNativeConfig(moduleId: string): ModuleAiNativeConfig | null {
  return MODULE_AI_NATIVE_CONFIGS.find(config => config.moduleId === moduleId) ?? null;
}

/** 按路由前缀最长匹配当前模块；不在六个模块内返回 null（入口组件不渲染）。 */
export function findModuleConfigByRoute(path: string): ModuleAiNativeConfig | null {
  const clean = (path || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  let matched: ModuleAiNativeConfig | null = null;
  let matchedLength = 0;
  for (const config of MODULE_AI_NATIVE_CONFIGS) {
    for (const rawPrefix of config.routePrefixes) {
      const prefix = rawPrefix.replace(/\/+$/, '');
      const hit = Boolean(prefix) && (clean === prefix || clean.startsWith(`${prefix}/`));
      if (hit && prefix.length > matchedLength) {
        matched = config;
        matchedLength = prefix.length;
      }
    }
  }
  return matched;
}
