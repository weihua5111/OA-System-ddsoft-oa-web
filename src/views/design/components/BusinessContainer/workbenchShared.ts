/**
 * 工作台卡片业务组件 - 共享配置助手
 * 提供默认配置、静态下拉选项与轮播图列表加载逻辑，供 8 个卡片 Config 组件复用。
 * 下拉选项与默认值来自编辑器预览专用静态目录（./workbenchDemoData），与用户可见业务页面无关。
 */
import { ref } from 'vue';
import { fetchActiveCarousels } from '@/service/api/carousel';
// 20261106-chenweihua（T6）：预览静态目录迁出 wecom/data.ts，见 ./workbenchDemoData
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { materialList, quickAppList, workbenchCategories } from './workbenchDemoData';

/** 信息栏目展示的栏目下拉选项 */
export const noticeColumnOptions: { label: string; value: string }[] = [
  { label: '通知公告', value: 'notice' },
  { label: '重要信息', value: 'important' }
];

/** 信息栏目展示的栏目默认值 */
export const DEFAULT_NOTICE_COLUMNS = ['notice', 'important'];

/** 常用入口（快捷应用）下拉选项 */
export const quickAppOptions = quickAppList.map(a => ({ label: a.name, value: a.id }));

/** 常用入口默认全选 id */
export const DEFAULT_QUICK_APPS = quickAppList.map(a => a.id);

/** 系统应用分类下拉选项 */
export const categoryOptions = workbenchCategories.map(c => ({ label: c.name, value: c.id }));

/** 系统应用全部分类 id（用于校验） */
export const VALID_CATEGORY_IDS = workbenchCategories.map(c => c.id);

/** 常用资料下拉选项（文件夹 + 文件） */
export const materialOptions = materialList.map(m => ({ label: m.name, value: m.id }));

/** 常用资料默认全选 id */
export const DEFAULT_MATERIALS = materialList.map(m => m.id);

/** 数据源下拉 tab 展示名映射（供动态数据/待办数据渲染二级筛选） */
export const statSourceLabelMap: Record<string, string> = {
  all: '全部',
  hr: '人事系统',
  erp: 'ERP',
  finance: '财务'
};

/** 归一化数据源列表：非数组/空时回退默认；逐项补齐字段保证旧数据兼容 */
function normalizeStatSources(raw: unknown) {
  const defaults = [
    { id: 'all', name: '全部', enabled: true },
    { id: 'hr', name: '人事系统', enabled: true },
    { id: 'erp', name: 'ERP', enabled: true },
    { id: 'finance', name: '财务', enabled: true }
  ];
  if (!Array.isArray(raw) || raw.length === 0) return defaults;
  return raw
    .map(s => ({
      id: String((s as any)?.id ?? ''),
      name: String((s as any)?.name ?? ''),
      enabled: (s as any)?.enabled !== false
    }))
    .filter(s => s.id && s.name);
}

/** 归一化 id 数组：仅保留合法 id，空/非法时回退默认 */
function normalizeIds(raw: unknown, validIds: number[], fallback: number[]): number[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...fallback];
  const selected = raw.map(v => Number(v)).filter(v => validIds.includes(v));
  return selected.length ? selected : [...fallback];
}

/**
 * 生成默认工作台卡片组件配置（独立副本）。
 */
export function createDefaultWorkbenchConfig(): WorkbenchComponentConfig {
  return {
    carouselId: null,
    bannerColorMode: 'theme',
    bannerColor: '#0E42D2',
    statSources: normalizeStatSources(null),
    noticeCarouselId: null,
    noticeColumns: [...DEFAULT_NOTICE_COLUMNS],
    quickApps: [...DEFAULT_QUICK_APPS],
    appCategoryIds: [],
    materials: [...DEFAULT_MATERIALS],
    materialView: 'list'
  };
}

/**
 * 归一化配置：与默认配置合并补全缺失字段，保证旧数据/异常数据兼容。
 */
export function normalizeWorkbenchConfig(raw: unknown): WorkbenchComponentConfig {
  const d = createDefaultWorkbenchConfig();
  const r = (raw || {}) as WorkbenchComponentConfig;
  return {
    carouselId: r.carouselId ?? d.carouselId,
    bannerColorMode: r.bannerColorMode === 'custom' ? 'custom' : 'theme',
    bannerColor: typeof r.bannerColor === 'string' ? r.bannerColor : d.bannerColor,
    statSources: normalizeStatSources(r.statSources),
    noticeCarouselId: r.noticeCarouselId ?? d.noticeCarouselId,
    noticeColumns: Array.isArray(r.noticeColumns) && r.noticeColumns.length ? r.noticeColumns : [...d.noticeColumns!],
    quickApps: normalizeIds(r.quickApps, DEFAULT_QUICK_APPS, DEFAULT_QUICK_APPS),
    appCategoryIds: Array.isArray(r.appCategoryIds)
      ? r.appCategoryIds.map(Number).filter(id => VALID_CATEGORY_IDS.includes(id))
      : [],
    materials: normalizeIds(r.materials, DEFAULT_MATERIALS, DEFAULT_MATERIALS),
    materialView: r.materialView === 'grid' ? 'grid' : 'list'
  };
}

/**
 * 组合式函数：加载轮播图下拉选项（来自 /portal/portal/carousel 启用列表）。
 * 供轮播横幅/信息栏目 Config 复用。
 */
export function useCarouselOptions() {
  const options = ref<{ label: string; value: string | number }[]>([]);
  const loading = ref(false);

  async function load() {
    loading.value = true;
    try {
      const list = await fetchActiveCarousels();
      options.value = list.map(c => ({
        label: c.title || c.name || `轮播图${c.id}`,
        value: c.id as string | number
      }));
    } catch (e) {
      console.error('[workbenchShared] 加载轮播图列表失败', e);
    } finally {
      loading.value = false;
    }
  }

  return { options, loading, load };
}
