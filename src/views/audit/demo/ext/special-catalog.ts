/**
 * 20261227：专项审计 2.0 目录注册表（11 大类 / 46 类专项审计）。
 * 数据按分区落在 special-data-a…e.ts，本文件负责聚合、排序与按 key 检索。
 * 所有类型均对应一个可达路由（既有专题页或本次新增专题页），不做空壳目录项。
 */
import type { SpecialCategoryDef, SpecialTypeDef } from './special-expansion-types';
import { SPECIAL_DATA_A } from './special-data-a';
import { SPECIAL_DATA_B } from './special-data-b';
import { SPECIAL_DATA_C } from './special-data-c';
import { SPECIAL_DATA_D } from './special-data-d';
import { SPECIAL_DATA_E } from './special-data-e';

export const SPECIAL_CATEGORIES: SpecialCategoryDef[] = [
  { key: 'accountability', name: '责任与治理', icon: 'project', desc: '经济责任、政策落实、绩效评价与整改回头看' },
  {
    key: 'finance',
    name: '财务与收支',
    icon: 'debt',
    desc: '财务收支、预算执行、费用资金、收入应收、税务、科研与专项资金、薪酬三公'
  },
  { key: 'engineering', name: '工程与采购', icon: 'box', desc: '工程全过程、招投标、合同采购、供应商与供应链' },
  { key: 'treasury', name: '资金与资产', icon: 'limit', desc: '资金司库、资产存货、融资性贸易' },
  {
    key: 'investment',
    name: '投资与资本',
    icon: 'strategy',
    desc: '投资后评价、股权投资并购、亏损企业治理、投资与价值审计'
  },
  { key: 'strategy', name: '战略与经营', icon: 'radar', desc: '战略审计、经营绩效、管理审计与战略诊断' },
  { key: 'global', name: '境外与国际化', icon: 'penetrate', desc: '境外机构审计与境外经营合规' },
  {
    key: 'digital',
    name: 'IT 与数据',
    icon: 'matrix',
    desc: 'IT 审计、网络安全与数据合规、数字化转型与数据资产、数据/隐私/IT/AI 治理'
  },
  { key: 'integrity', name: '舞弊与合规', icon: 'shield', desc: '反舞弊、合规管理、关联交易与新兴风险' },
  { key: 'sustainability', name: '安全与可持续', icon: 'tree', desc: '安全环保双碳、自然资源资产离任审计与 ESG' },
  { key: 'assurance', name: '迎检与保障', icon: 'check', desc: '迎检管理与审计场景包中心' }
];

export const SPECIAL_CATEGORY_MAP: Record<string, SpecialCategoryDef> = Object.fromEntries(
  SPECIAL_CATEGORIES.map(c => [c.key, c])
);

/** 全量专项类型（按分类声明顺序排序） */
export const SPECIAL_TYPES: SpecialTypeDef[] = [
  ...SPECIAL_DATA_A,
  ...SPECIAL_DATA_B,
  ...SPECIAL_DATA_C,
  ...SPECIAL_DATA_D,
  ...SPECIAL_DATA_E
].sort((a, b) => {
  const ai = SPECIAL_CATEGORIES.findIndex(c => c.key === a.category);
  const bi = SPECIAL_CATEGORIES.findIndex(c => c.key === b.category);
  return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
});

export const SPECIAL_TYPE_MAP: Record<string, SpecialTypeDef> = Object.fromEntries(SPECIAL_TYPES.map(t => [t.key, t]));

export function getSpecialType(key: string): SpecialTypeDef | undefined {
  return SPECIAL_TYPE_MAP[key];
}

export function listSpecialTypesByCategory(category: string): SpecialTypeDef[] {
  return SPECIAL_TYPES.filter(t => t.category === category);
}
