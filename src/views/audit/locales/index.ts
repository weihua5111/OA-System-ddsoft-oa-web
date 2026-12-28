/**
 * 20261227-chenweihua：内控审计壳层国际化与角色视角共享状态（L5 Shell 成熟度）。
 * - 语言：localStorage 持久化（audit-locale），默认 zh-CN；中文导航标题仍以 nav.ts 为唯一种子，
 *   英文走 en-US.ts 的 path → title 映射，不改 nav.ts、不改业务数据。
 * - 视角：复用侧栏既有 audit-nav-role 存储键与 nav.ts 的 AUDIT_GROUP_ROLES / AUDIT_MORE_GROUP_ROLES，
 *   侧栏过滤与外壳路由级无权限判断共用同一份单例状态，避免两处口径分叉。
 */
import { type Ref, computed, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import {
  AUDIT_GROUP_ROLES,
  AUDIT_MORE_GROUP_ROLES,
  AUDIT_NAV_ALL,
  AUDIT_ROLE_LABELS,
  type AuditNavItem,
  type AuditNavRole
} from '../nav';
import { type AuditMessages, zhCN } from './zh-CN';
import { enUS } from './en-US';

export type AuditLocale = 'zh-CN' | 'en-US';

const LOCALE_STORAGE_KEY = 'audit-locale';
const ROLE_STORAGE_KEY = 'audit-nav-role';

const DICTIONARIES: Record<AuditLocale, AuditMessages> = {
  'zh-CN': zhCN,
  'en-US': enUS
};

function detectLocale(): AuditLocale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en-US' || saved === 'zh-CN') return saved;
  } catch {
    // 隐私模式等场景 localStorage 不可用时回退默认中文
  }
  return 'zh-CN';
}

const locale = ref<AuditLocale>(detectLocale());
const messages = computed<AuditMessages>(() => DICTIONARIES[locale.value]);

watch(
  locale,
  value => {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, value);
    } catch {
      // ignore storage error
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = value === 'en-US' ? 'en' : 'zh-CN';
    }
  },
  { immediate: true }
);

export function formatMessage(template: string, params?: Record<string, string>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => params[key] ?? match);
}

export function useAuditI18n() {
  function setLocale(next: AuditLocale): void {
    locale.value = next;
  }

  function toggleLocale(): void {
    locale.value = locale.value === 'zh-CN' ? 'en-US' : 'zh-CN';
  }

  /** 导航项标题：英文优先查 path 映射，中文始终取 nav.ts 种子标题 */
  function tNav(item: AuditNavItem): string {
    if (locale.value === 'en-US') return messages.value.navTitles[item.path] || item.title;
    return item.title;
  }

  /** 按 path 取译文标题，供顶栏面包屑 / document.title 使用 */
  function tPath(path: string, fallback?: string): string {
    const item = AUDIT_NAV_ALL.find(nav => nav.path === path);
    if (locale.value === 'en-US') {
      return messages.value.navTitles[path] || item?.title || fallback || path;
    }
    return item?.title || fallback || path;
  }

  function tCategory(title: string): string {
    return messages.value.categories[title] || title;
  }

  function tGroup(title: string): string {
    return messages.value.groups[title] || title;
  }

  function tRole(role: AuditNavRole): string {
    return messages.value.roles[role] || AUDIT_ROLE_LABELS[role];
  }

  return {
    locale,
    messages,
    setLocale,
    toggleLocale,
    formatMessage,
    tNav,
    tPath,
    tCategory,
    tGroup,
    tRole
  };
}

// ===== 角色视角共享单例（首次在组件 setup 中创建，确保 pinia 已激活） =====

let roleRef: Ref<AuditNavRole> | null = null;

function detectRole(): AuditNavRole {
  try {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY) as AuditNavRole | null;
    if (saved && saved in AUDIT_ROLE_LABELS) return saved;
  } catch {
    // 隐私模式下 localStorage 不可用时退回登录角色/默认视角
  }
  const authStore = useAuthStore();
  const roles = (authStore.userInfo.roles || []).map(String).join(' ').toLowerCase();
  if (/admin|super|管理员|超级/.test(roles)) return 'all';
  if (/compliance|合规/.test(roles)) return 'compliance';
  if (/audit|审计/.test(roles)) return 'audit';
  if (/risk|风控|内控/.test(roles)) return 'risk';
  if (/leader|领导|board|董事|gm|ceo/.test(roles)) return 'leader';
  // 演示态无登录角色时默认风险内控视角，保证首屏菜单清爽；可随时切“全部菜单”
  return 'risk';
}

function getRoleRef(): Ref<AuditNavRole> {
  if (!roleRef) {
    roleRef = ref<AuditNavRole>(detectRole());
    watch(roleRef, value => {
      try {
        localStorage.setItem(ROLE_STORAGE_KEY, value);
      } catch {
        // ignore storage error
      }
    });
  }
  return roleRef;
}

/** 解析当前路由相对 /audit 的导航项：先精确匹配，再按最长前缀匹配详情页（如 rcm/:id） */
export function resolveAuditNav(relPath: string): AuditNavItem | undefined {
  const rel = relPath.replace(/^\/+|\/+$/g, '');
  if (!rel) return undefined;
  const exact = AUDIT_NAV_ALL.find(item => item.path === rel);
  if (exact) return exact;
  const prefix = AUDIT_NAV_ALL.filter(item => rel.startsWith(`${item.path}/`)).sort(
    (a, b) => b.path.length - a.path.length
  )[0];
  return prefix;
}

/** 判断导航项所属分组是否对当前视角可见；未配置角色限制的分组默认可见 */
export function isAuditItemAllowed(item: AuditNavItem, role: AuditNavRole): boolean {
  if (role === 'all') return true;
  const allowed = AUDIT_GROUP_ROLES[item.group] ?? AUDIT_MORE_GROUP_ROLES[item.group];
  return !allowed || allowed.includes(role);
}

export function useAuditRole() {
  const role = getRoleRef();

  const roleOptions = computed(() =>
    (Object.keys(AUDIT_ROLE_LABELS) as AuditNavRole[]).map(value => ({
      value,
      label: messages.value.roles[value] || AUDIT_ROLE_LABELS[value]
    }))
  );

  function setRole(next: AuditNavRole): void {
    role.value = next;
  }

  /** 高频大类分组可见性（对齐 AuditSidebar 旧 groupAllowed） */
  function groupAllowed(group: string): boolean {
    return isAuditItemAllowed({ group, path: '', title: '', icon: '' }, role.value);
  }

  /** 低频分组可见性（对齐旧 moreGroupAllowed，合并两张角色表） */
  function moreGroupAllowed(group: string): boolean {
    return isAuditItemAllowed({ group, path: '', title: '', icon: '' }, role.value);
  }

  function isItemAllowed(item: AuditNavItem): boolean {
    return isAuditItemAllowed(item, role.value);
  }

  return {
    role,
    roleOptions,
    setRole,
    groupAllowed,
    moreGroupAllowed,
    isItemAllowed,
    resolveNavByPath: resolveAuditNav
  };
}
