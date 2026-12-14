/**
 * 20261214-chenweihua
 * /app-admin 同源的应用分类取数（唯一事实源）
 *
 * 为什么单独成一个文件：
 *   /wecom/apps-standalone、设计器素材「综合应用」「系统应用」三处都要同一份口径 ——
 *   分类取 POST /sys/appAdminClassify/getTree（/app-admin 独立表 sys_app_admin_classify），
 *   应用取 /sys/form/app/list 全量（走 shared-request 的 5s 合并缓存），
 *   再按 app.appGroup（逗号分隔的分类 id 串）归到各分类下。
 *   逻辑原先只写在 wecom-apps.vue 里，素材再加一处就得抄一遍；归组口径（尤其是
 *   「应用页面显示」开关到底在哪一步收口）一旦两处写法不一致就是隐性 bug，故提取共用。
 *
 * 口径要点（改动前请先读）：
 *   1. 必须用 /sys/form/app/list，不能用 findSubscriptAppList —— 后者后端写死只返回
 *      app_show_status=1 的应用，关闭「手机显示」的应用会被算成 0 个，与 /app-admin 对不上。
 *   2. 分类表单的「应用页面显示」(showInApps='1') 才是展示开关；后端 getTree 不过滤
 *      （/app-admin 管理页要看全部分类），所以只在这里收口。String() 兼容历史数据里的数字 1。
 *   3. 分类 id 是后端雪花 ID（ToStringSerializer 出来是字符串），一律按字符串比对，
 *      Number() 会丢精度导致归组匹配不上。
 *   4. 调用方显式挑过分类（pickedIds 非空）时以「所选」为准，忽略 showInApps 开关 ——
 *      用户明确挑了就要显示；没挑才按开关取全部启用分类。
 */
import {
  type App as AdminApp,
  type AppClassify as AdminAppClassify,
  fetchGetAppClassifyTree
} from '@/service/api/system/app-admin';
import type { AppOpenLink } from '@/utils/app-link';
import { fetchAppSimpleListShared } from './shared-request';

/** 应用统一展示模型（后端 AppEntity → 卡片模板字段，工作台/应用页/设计器同一口径） */
export interface AppView {
  id: string;
  name: string;
  desc: string;
  color: string;
  icon: string;
  iconName: string;
  /** 原始应用记录（仅 /app-admin 同源数据有），点击卡片时按【设置链接】打开 */
  link?: AppOpenLink | null;
}

/** 分类视图模型（标题=分类名，icon=分类配置的图标编码） */
export interface CategoryView {
  id: string;
  name: string;
  icon: string;
  apps: AppView[];
}

/** 图标是否为图片地址（http(s)://、站内绝对路径、data:image）——与工作台同规则 */
export function isImgIcon(icon?: string): boolean {
  return typeof icon === 'string' && /^(https?:\/\/|\/|data:image)/.test(icon);
}

/** 分类树拍平：归组只认叶子与否无关，appGroup 里存的可能是任意层级分类 id */
export function flattenClassifyTree(nodes: AdminAppClassify[]): AdminAppClassify[] {
  const flat: AdminAppClassify[] = [];
  for (const node of nodes || []) {
    if (node && node.id !== undefined && node.id !== null) {
      flat.push(node);
      if (node.children?.length) flat.push(...flattenClassifyTree(node.children));
    }
  }
  return flat;
}

/** /sys/form/app/list 正常返回裸数组，兼容下部分环境包成 { data: [] } 的情况 */
export function unwrapAdminApps(data: unknown): AdminApp[] {
  if (Array.isArray(data)) return data as AdminApp[];
  const inner = (data as { data?: unknown } | null)?.data;
  return Array.isArray(inner) ? (inner as AdminApp[]) : [];
}

/** /app-admin 应用模型 → 卡片模型；webIcon 是该页面实际用于卡片封面的字段 */
export function toAdminAppView(a: AdminApp, index: number): AppView {
  const icon = a.webIcon || a.appIcon || '';
  return {
    id: String(a.id ?? `${a.appName ?? 'app'}-${index}`),
    name: a.appName || '',
    desc: a.appDescription || '',
    // App 模型没有背景色字段，留空让卡片用默认主色
    color: '',
    icon,
    iconName: icon && !isImgIcon(icon) ? icon : 'grid',
    // 保留原始记录，点击时交给 utils/app-link 解析链接（与 /app-admin「查看」同一套规则）
    link: a
  };
}

/**
 * 分类树 + 应用列表 → 分类视图。
 * pickedIds 为空数组 = 按「应用页面显示」开关取全部启用分类（/wecom/apps-standalone 口径）。
 */
export function buildAdminCategories(tree: AdminAppClassify[], apps: AdminApp[], pickedIds: string[]): CategoryView[] {
  const picked = (pickedIds || []).map(String);
  return flattenClassifyTree(tree)
    .filter(c => (picked.length ? picked.includes(String(c.id)) : String(c.showInApps ?? '') === '1'))
    .map(c => {
      const id = String(c.id);
      const matched = apps.filter(a =>
        String(a.appGroup || '')
          .split(',')
          .map(s => s.trim())
          .includes(id)
      );
      return {
        id,
        name: c.groupName || c.classifyName || c.classifyCode || id,
        icon: c.icon || '',
        apps: matched.filter(a => a.appName).map(toAdminAppView)
      };
    });
}

/** 拉一次 /app-admin 同源的分类与应用（应用走 5s 合并缓存，重复调用不会重复打接口） */
export async function loadAdminCategories(pickedIds: string[]): Promise<CategoryView[]> {
  const [treeRes, appRes] = await Promise.all([fetchGetAppClassifyTree(), fetchAppSimpleListShared()]);
  const tree: AdminAppClassify[] = treeRes.error ? [] : treeRes.data || [];
  const apps = appRes.error ? [] : unwrapAdminApps(appRes.data);
  return buildAdminCategories(tree, apps, pickedIds);
}

/**
 * 多个分类的应用摊平成一个列表，按应用 id 去重。
 * 一个应用可以同时挂在多个分类下（appGroup 是多值），不去重就会在网格里重复出现。
 */
export function flattenCategoryApps(cats: CategoryView[]): AppView[] {
  const seen = new Set<string>();
  const list: AppView[] = [];
  for (const cat of cats) {
    for (const app of cat.apps) {
      if (!seen.has(app.id)) {
        seen.add(app.id);
        list.push(app);
      }
    }
  }
  return list;
}
