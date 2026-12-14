/**
 * 2026-10-06 chenweihua
 * Studio 工作台卡片配置共享选项与映射
 * 供 8 个 workbench 卡片设置面板复用：
 *   1) 静态下拉选项、默认值（与 design/workbenchShared 同源）；
 *   2) wecom iconName -> lucide class 映射（viewer 用 i-lucide-* 渲染，缺失名逐项验证）；
 *   3) design 契约 id 列表 -> studio viewer 扁平数据映射（前端配置即时生效，后端契约键保留）。
 * 数据来自编辑器预览专用静态目录（./workbenchCatalog，自包含静态数据），与用户可见业务页面无关。
 */
import { ref } from 'vue';
import type { CarouselDetail } from '@/service/api/carousel';
import { fetchActiveCarousels } from '@/service/api/carousel';
// 20261214-chenweihua：信息栏目下拉与工作台设置 / 信息中心配置同源（GET 全量应用分类 + 本地组树）
import {
  type AppClassify,
  type ClassifyTreeOption,
  buildClassifyTree,
  fetchGetAllAppClassifyList
} from '@/service/api/app-classify';
// 20261106-chenweihua（T6）：预览静态目录迁出 wecom/data.ts，见 ./workbenchCatalog（自包含静态数据）
import { materialList, quickAppList, workbenchCategories } from './workbenchCatalog';
import type { MaterialItem, QuickApp, WorkbenchCategory } from './workbenchCatalog';

/**
 * wecom iconName -> lucide 图标名映射。
 * 仅收录 lucide 中不存在的名（已用 @iconify-json/lucide/icons.json 逐项验证），
 * 其余同名直接使用，杜绝空白图标。
 */
const ICON_NAME_TO_LUCIDE: Record<string, string> = {
  'bar-chart': 'bar-chart-3',
  'edit-3': 'square-pen',
  'help-circle': 'life-buoy',
  'info-circle': 'info',
  layout: 'layout-grid',
  tool: 'wrench',
  'user-circle': 'circle-user',
  'file-signature': 'signature'
};

/** 转 lucide class：未知 / 空 iconName 返回空串（viewer 有首字符兜底） */
export function toLucideClass(iconName?: string): string {
  const name = iconName ? (ICON_NAME_TO_LUCIDE[iconName] ?? iconName) : '';
  return name ? `i-lucide-${name}` : '';
}

/** 信息栏目展示的栏目下拉选项 */
export const noticeColumnOptions: { label: string; value: string }[] = [
  { label: '通知公告', value: 'notice' },
  { label: '重要信息', value: 'important' }
];

/** 信息栏目默认值 */
export const DEFAULT_NOTICE_COLUMNS = ['notice', 'important'];

/** 常用入口（快捷应用）下拉选项 */
export const quickAppOptions = quickAppList.map(a => ({ label: a.name, value: a.id }));

/** 常用入口默认全选 id */
export const DEFAULT_QUICK_APPS = quickAppList.map(a => a.id);

/** 系统应用分类下拉选项 */
export const categoryOptions = workbenchCategories.map(c => ({ label: c.name, value: c.id }));

/** 系统应用全部分类 id */
export const VALID_CATEGORY_IDS = workbenchCategories.map(c => c.id);

/** 常用资料下拉选项（文件夹 + 文件） */
export const materialOptions = materialList.map(m => ({ label: m.name, value: m.id }));

/** 常用资料默认全选 id */
export const DEFAULT_MATERIALS = materialList.map(m => m.id);

/** 数据源默认列表（'all' 为聚合源，不可取消） */
export const DEFAULT_STAT_SOURCES = [
  { id: 'all', name: '全部', enabled: true },
  { id: 'hr', name: '人事系统', enabled: true },
  { id: 'erp', name: 'ERP', enabled: true },
  { id: 'finance', name: '财务', enabled: true }
];

/** 数据源项结构（与 design/WorkbenchComponentConfig.statSources 保持一致） */
export interface StatSourceLike {
  id: string;
  name: string;
  enabled: boolean;
}

/**
 * 组合式函数：加载轮播图下拉选项（来自 /portal/portal/carousel 启用列表）。
 * 供轮播横幅 / 信息栏目设置面板复用。
 */
export function useCarouselOptions() {
  const options = ref<{ label: string; value: string | number }[]>([]);
  const loading = ref(false);

  async function load() {
    loading.value = true;
    try {
      const list: CarouselDetail[] = await fetchActiveCarousels();
      options.value = list.map(c => ({
        label: c.title || c.name || `轮播图${c.id}`,
        value: c.id as string | number
      }));
    } catch (e) {
      // eslint-disable-next-line no-console -- 配置面板加载轮播图失败需输出调试信息
      console.error('[workbenchOptions] 加载轮播图列表失败', e);
    } finally {
      loading.value = false;
    }
  }

  return { options, loading, load };
}

/**
 * 组合式函数：加载「信息栏目」分类树（业务类型=信息 的应用分类，含子栏目层级）。
 *
 * 20261214-chenweihua：供设计器「通知公告」素材设置面板使用，数据口径与
 * /svc/basic?menu=workbench 的信息栏目多选、/info/system/config 的栏目选择完全一致：
 * 都取 GET /sys/appClassify/list 全量分类，再用 buildClassifyTree 按业务类型「信息」裁剪。
 * 必须用不分页的 GET：POST /list 是分页接口，分类一多「信息」栏目会整块丢失。
 */
export function useInfoColumnTree() {
  const tree = ref<ClassifyTreeOption[]>([]);
  const loading = ref(false);

  async function load() {
    loading.value = true;
    try {
      const { data, error } = await fetchGetAllAppClassifyList();
      if (error) return;
      // 「信息」在分类表里存在中文名与英文码两种写法，两个都传才能拿全（口径同 /info/system/config）
      tree.value = buildClassifyTree((data || []) as AppClassify[], ['信息', 'info']);
    } catch (e) {
      // eslint-disable-next-line no-console -- 配置面板加载信息栏目失败需输出调试信息
      console.error('[workbenchOptions] 加载信息栏目分类失败', e);
    } finally {
      loading.value = false;
    }
  }

  return { tree, loading, load };
}

/* design 契约 id 列表 -> studio viewer 扁平数据映射 */

/**
 * 常用应用 id 列表 -> studio QuickEntry viewer 的 appList。
 * 图标经 toLucideClass 映射，url 为空（wecom 静态数据无跳转地址）。
 */
export function quickAppsToAppList(ids: number[]): Array<{
  id: string;
  name: string;
  icon: string;
  color: string;
  badge?: string | number;
  url: string;
}> {
  return quickAppList
    .filter(q => ids.includes(q.id))
    .map(q => ({
      id: String(q.id),
      name: q.name,
      icon: toLucideClass(q.iconName),
      color: q.color,
      badge: q.badge,
      url: ''
    }));
}

/**
 * 应用分类 id 列表 -> studio SystemApps viewer 的 categories。
 * 空数组 = 全部；apps 图标经 toLucideClass 映射。
 */
export function categoryIdsToCategories(ids: number[]): Array<{
  id: string;
  name: string;
  badge?: string | number;
  apps: Array<{
    id: string;
    name: string;
    icon: string;
    color: string;
    desc: string;
    url: string;
    badge?: string | number;
    isNew?: boolean;
  }>;
}> {
  const list: WorkbenchCategory[] = ids.length
    ? workbenchCategories.filter(c => ids.includes(c.id))
    : workbenchCategories;
  return list.map(c => ({
    id: String(c.id),
    name: c.name,
    badge: c.badge,
    apps: c.apps.map(a => ({
      id: String(a.id),
      name: a.name,
      icon: toLucideClass(a.iconName),
      color: a.color,
      desc: a.desc ?? '',
      url: '',
      badge: a.badge,
      isNew: a.isNew
    }))
  }));
}

/**
 * 资料 id 列表 -> studio CommonMaterials viewer 的 list。
 * type/size/time 取自 wecom 资料数据，与 viewer 展示字段对齐。
 */
export function materialIdsToList(ids: number[]): Array<{
  id: string;
  name: string;
  icon: string;
  color: string;
  type: string;
  size: string;
  time: string;
}> {
  const list: MaterialItem[] = materialList.filter(m => ids.includes(m.id));
  return list.map(m => ({
    id: String(m.id),
    name: m.name,
    icon: toLucideClass(m.iconName),
    color: m.color,
    type: m.type,
    size: m.size ?? '',
    time: m.modifiedTime ?? ''
  }));
}

/** wecom 快捷应用完整数据（供面板展示选中项数量等） */
export type { QuickApp, MaterialItem, WorkbenchCategory };
