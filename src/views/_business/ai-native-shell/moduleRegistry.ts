import type { ModuleAiNativeConfig } from './moduleEntry';
import { appAdminAiNativeConfig } from './modules/appAdmin';
import { basicSettingsAiNativeConfig } from './modules/basicSettings';
import { calendarAiNativeConfig } from './modules/calendar';
import { dataqueryAiNativeConfig } from './modules/dataquery';
import { filemanagerAiNativeConfig } from './modules/filemanager';
import { helpDocsAiNativeConfig } from './modules/helpDocs';
import { imAiNativeConfig } from './modules/im';
import { infoPortalAiNativeConfig } from './modules/infoPortal';
import { menuAdminAiNativeConfig } from './modules/menuAdmin';
import { okrAiNativeConfig } from './modules/okr';
import { portalCarouselAiNativeConfig } from './modules/portalCarousel';
import { roleAiNativeConfig } from './modules/role';
import { studioAiNativeConfig } from './modules/studio';
import { systemDeptAiNativeConfig } from './modules/systemDept';
import { systemPostAiNativeConfig } from './modules/systemPost';
import { systemTenantAiNativeConfig } from './modules/systemTenant';
import { systemUserAiNativeConfig } from './modules/systemUser';
import { workflowAiNativeConfig } from './modules/workflow';

/**
 * 六个业务模块的 AI 原生入口配置聚合（20261226-chenweihua）：
 * 集中在基础布局按当前路由前缀匹配挂载，避免改动六个超大经典页面模板；
 * 每个模块的语义意图、入参和回退路由只在这里登记一次。
 * 20261227-chenweihua：追加 Studio 模块（/studio/**），回退路由 /studio/editor/:projectId。
 * 20261228-chenweihua：追加 IM AI 工作台（/wecom/**），回退路由 /wecom。
 * 20261228-chenweihua：追加流程模块（/workflow/**），回退路由 /workflow/workflow/task。
 * 20261228-FE-ADMIN-MODULES：新增 9 个管理模块配置（应用管理 app-admin / 用户管理 system-user / 部门管理 system-dept /
 * 租户管理 system-tenant / 岗位管理 system-post / 菜单管理 menu-admin / 角色管理 role / 轮播图管理 portal-carousel /
 * 基础设置 basic-settings）。遵循 WORKFLOW-FE-01 先例插入在 IM 之前，保留既有 imModuleAiNative「IM 为注册表末项」断言。
 */
export const MODULE_AI_NATIVE_CONFIGS: readonly ModuleAiNativeConfig[] = [
  filemanagerAiNativeConfig,
  helpDocsAiNativeConfig,
  infoPortalAiNativeConfig,
  calendarAiNativeConfig,
  dataqueryAiNativeConfig,
  okrAiNativeConfig,
  studioAiNativeConfig,
  workflowAiNativeConfig,
  appAdminAiNativeConfig,
  systemUserAiNativeConfig,
  systemDeptAiNativeConfig,
  systemTenantAiNativeConfig,
  systemPostAiNativeConfig,
  menuAdminAiNativeConfig,
  roleAiNativeConfig,
  portalCarouselAiNativeConfig,
  basicSettingsAiNativeConfig,
  imAiNativeConfig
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
