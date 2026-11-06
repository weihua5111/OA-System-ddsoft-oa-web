/**
 * 20261106-chenweihua（T6）
 * workbenchOptions 映射函数单测：
 * 校验静态预览目录迁出（workbenchCatalog）后，配置面板下拉/默认值与
 * design 契约 id 列表 -> studio viewer 扁平数据映射的行为不变。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchActiveCarousels } from '@/service/api/carousel';
import { materialList, quickAppList, workbenchCategories } from './workbenchCatalog';
import {
  DEFAULT_MATERIALS,
  DEFAULT_QUICK_APPS,
  VALID_CATEGORY_IDS,
  categoryIdsToCategories,
  categoryOptions,
  materialIdsToList,
  materialOptions,
  quickAppOptions,
  quickAppsToAppList,
  toLucideClass,
  useCarouselOptions
} from './workbenchOptions';

vi.mock('@/service/api/carousel', () => ({
  fetchActiveCarousels: vi.fn()
}));

describe('toLucideClass', () => {
  it('映射表内的 iconName 转成别名 class', () => {
    expect(toLucideClass('bar-chart')).toBe('i-lucide-bar-chart-3');
    expect(toLucideClass('edit-3')).toBe('i-lucide-square-pen');
    expect(toLucideClass('file-signature')).toBe('i-lucide-signature');
  });

  it('映射表外的 iconName 同名直用', () => {
    expect(toLucideClass('calendar')).toBe('i-lucide-calendar');
  });

  it('空 / undefined 返回空串', () => {
    expect(toLucideClass(undefined)).toBe('');
    expect(toLucideClass('')).toBe('');
  });
});

describe('下拉选项与默认值（源自 workbenchCatalog 静态目录）', () => {
  it('quickAppOptions / DEFAULT_QUICK_APPS 与 quickAppList 逐项对应', () => {
    expect(quickAppOptions).toEqual(quickAppList.map(a => ({ label: a.name, value: a.id })));
    expect(DEFAULT_QUICK_APPS).toEqual(quickAppList.map(a => a.id));
  });

  it('categoryOptions / VALID_CATEGORY_IDS 与 workbenchCategories 逐项对应', () => {
    expect(categoryOptions).toEqual(workbenchCategories.map(c => ({ label: c.name, value: c.id })));
    expect(VALID_CATEGORY_IDS).toEqual(workbenchCategories.map(c => c.id));
  });

  it('materialOptions / DEFAULT_MATERIALS 与 materialList 逐项对应', () => {
    expect(materialOptions).toEqual(materialList.map(m => ({ label: m.name, value: m.id })));
    expect(DEFAULT_MATERIALS).toEqual(materialList.map(m => m.id));
  });

  it('预览目录文案为编辑器口径的纯字符串（不再是 { zh, en } 语言对）', () => {
    expect(typeof quickAppList[0].name).toBe('string');
    expect(typeof workbenchCategories[0].name).toBe('string');
    expect(typeof materialList[0].name).toBe('string');
  });
});

describe('quickAppsToAppList', () => {
  it('按 id 过滤并转为 viewer 扁平结构', () => {
    const src = quickAppList.filter(q => q.badge !== undefined);
    const out = quickAppsToAppList(src.map(q => q.id));
    expect(out).toHaveLength(src.length);
    out.forEach((item, i) => {
      expect(item.id).toBe(String(src[i].id));
      expect(item.name).toBe(src[i].name);
      expect(item.icon).toBe(toLucideClass(src[i].iconName));
      expect(item.badge).toBe(src[i].badge);
      expect(item.url).toBe('');
    });
  });

  it('未知 id 被忽略，空列表返回空数组', () => {
    expect(quickAppsToAppList([999999])).toEqual([]);
    expect(quickAppsToAppList([])).toEqual([]);
  });
});

describe('categoryIdsToCategories', () => {
  it('空数组 = 全部类目', () => {
    const out = categoryIdsToCategories([]);
    expect(out).toHaveLength(workbenchCategories.length);
    expect(out[0].apps).toHaveLength(workbenchCategories[0].apps.length);
  });

  it('按 id 过滤；apps 字段完整映射，desc 缺失兜底空串', () => {
    const target = workbenchCategories[0];
    const out = categoryIdsToCategories([target.id]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe(String(target.id));
    expect(out[0].badge).toBe(target.badge);
    target.apps.forEach((app, i) => {
      expect(out[0].apps[i].desc).toBe(app.desc ?? '');
      expect(out[0].apps[i].icon).toBe(toLucideClass(app.iconName));
      expect(out[0].apps[i].url).toBe('');
      expect(out[0].apps[i].isNew).toBe(app.isNew);
    });
  });
});

describe('materialIdsToList', () => {
  it('type/size/time 与 viewer 展示字段对齐', () => {
    const folder = materialList.find(m => m.type === 'folder')!;
    const doc = materialList.find(m => m.size !== undefined)!;
    const out = materialIdsToList([folder.id, doc.id]);
    expect(out[0]).toEqual({
      id: String(folder.id),
      name: folder.name,
      icon: toLucideClass(folder.iconName),
      color: folder.color,
      type: folder.type,
      size: '',
      time: folder.modifiedTime ?? ''
    });
    expect(out[1].size).toBe(doc.size);
    expect(out[1].time).toBe(doc.modifiedTime);
  });

  it('未知 id 被过滤', () => {
    expect(materialIdsToList([999999])).toEqual([]);
  });
});

describe('useCarouselOptions', () => {
  beforeEach(() => {
    vi.mocked(fetchActiveCarousels).mockReset();
  });

  it('加载后按 title > name > 轮播图id 生成下拉', async () => {
    vi.mocked(fetchActiveCarousels).mockResolvedValue([
      { id: 1, title: 'A', name: 'x' },
      { id: 2, name: 'B' },
      { id: 3 }
    ] as any);
    const { options, load, loading } = useCarouselOptions();
    await load();
    expect(loading.value).toBe(false);
    expect(options.value).toEqual([
      { label: 'A', value: 1 },
      { label: 'B', value: 2 },
      { label: '轮播图3', value: 3 }
    ]);
  });

  it('接口异常时不抛错、保持空选项', async () => {
    vi.mocked(fetchActiveCarousels).mockRejectedValue(new Error('network'));
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { options, loading, load } = useCarouselOptions();
    await load();
    expect(options.value).toEqual([]);
    expect(loading.value).toBe(false);
    spy.mockRestore();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
});
