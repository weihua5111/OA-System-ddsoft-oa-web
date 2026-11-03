/**
 * 客户高级筛选的「设置筛选字段」与「快速搜索」
 *
 * 20261029-chenweihua：原型《高级筛选》页头右侧有两个入口 ——
 * 「设置字段」打开「设置筛选字段」弹窗（决定面板上出现哪几行筛选），
 * 「快速搜索」打开「快速搜索列表」（保存 / 切换一整套筛选条件）。
 * 这两件事都是**当前用户自己的偏好**，后端没有对应的表，
 * 所以这里的数据存在浏览器本地，页面上如实写明。
 */

/** 可选的筛选字段（原型「设置筛选字段」面板里的清单，按原型顺序） */
export const CRM_CUSTOMER_FILTER_FIELDS: { label: string; value: string }[] = [
  { label: '客户分类', value: 'advancedCategory' },
  { label: '客户类型', value: 'customerType' },
  { label: '客户状态', value: 'status' },
  { label: '客户星级', value: 'level' },
  { label: '下次跟进时间', value: 'nextFollowupPreset' },
  { label: '首字母筛选', value: 'firstLetter' },
  { label: '所属行业', value: 'industry' },
  { label: '归属人员', value: 'ownerIds' },
  { label: '客户来源', value: 'source' },
  { label: '人员规模', value: 'scale' },
  { label: '所在地区', value: 'region' },
  { label: '保护到期时间', value: 'protectExpireDate' },
  { label: '实际跟进时间', value: 'lastFollowupTime' },
  { label: '创建时间', value: 'createTime' },
  { label: '创建人员', value: 'createBy' },
  { label: '所属部门', value: 'deptName' },
  { label: '前归属人', value: 'preOwnerName' },
  { label: '前所属部门', value: 'preDeptName' },
  { label: '更新时间', value: 'updateTime' },
  { label: '获得时间', value: 'acquireTime' }
];

/** 设置筛选字段面板的标题 */
export const CRM_CUSTOMER_FILTER_FIELD_TITLE = '设置筛选字段';

/** 设置筛选字段面板的约束说明（原型原文） */
export const CRM_CUSTOMER_FILTER_FIELD_NOTE = '筛选字段不得少于5项，最多支持7个筛选字段';

/** 设置筛选字段面板的恢复默认按钮 */
export const CRM_CUSTOMER_FILTER_FIELD_RESTORE = '恢复默认';

/** 筛选字段的最少 / 最多可选数量 */
export const CRM_CUSTOMER_FILTER_FIELD_MIN = 5;
export const CRM_CUSTOMER_FILTER_FIELD_MAX = 7;

/** 默认启用的筛选字段（原型面板默认显示的前 7 行） */
export const CRM_CUSTOMER_FILTER_FIELD_DEFAULTS: string[] = [
  'advancedCategory',
  'customerType',
  'status',
  'level',
  'nextFollowupPreset',
  'firstLetter',
  'industry'
];

/** 快速搜索的文案 */
export const CRM_CUSTOMER_QUICK_SEARCH = {
  /** 面板标题 */
  panelTitle: '快速搜索',
  /** 列表标题 */
  listTitle: '快速搜索列表',
  /** 名称列的表头 */
  nameTitle: '快速搜索名称',
  /** 列表项的副标题 */
  shortTitle: '快捷搜索名称',
  /** 列表项的提示 */
  hint: '点击名称切换快速搜索',
  /** 新建按钮 */
  createLabel: '新建快速搜索',
  /** 新建弹窗的标题 */
  createTitle: '新建快速搜索',
  /** 新建弹窗的输入框标签 */
  nameLabel: '设置名称：',
  /** 确定 */
  confirmLabel: '确定',
  /** 取消 */
  cancelLabel: '取消',
  /** 编辑 */
  editLabel: '编辑',
  /** 删除 */
  deleteLabel: '删除',
  /** 置顶 */
  topLabel: '置顶',
  /** 后端没有存储接口时的如实提示 */
  storageNote: '快速搜索方案保存在当前浏览器本地（localStorage），后端未提供个人筛选方案的存储接口。'
} as const;

/** 一条快速搜索方案 */
export interface CrmCustomerQuickSearchItem {
  /** 方案 id */
  id: string;
  /** 方案名称 */
  name: string;
  /** 保存时的筛选条件快照 */
  filters: Record<string, unknown>;
  /** 是否置顶 */
  top: boolean;
  /** 保存时间（ISO 字符串） */
  createTime: string;
}

/** 快速搜索方案的本地存储 key */
export const CRM_CUSTOMER_QUICK_SEARCH_KEY = 'crm.customer.quickSearch';

/**
 * 读本地的快速搜索方案。
 *
 * 20261029-chenweihua：读不出来（首次进入 / 用户清了缓存）就返回空数组，
 * 不抛错 —— 快速搜索是锦上添花的功能，不能因为它坏了就让整个筛选页打不开。
 */
export function loadCrmQuickSearch(): CrmCustomerQuickSearchItem[] {
  try {
    const raw = window.localStorage.getItem(CRM_CUSTOMER_QUICK_SEARCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CrmCustomerQuickSearchItem =>
        typeof item === 'object' && item !== null && typeof (item as CrmCustomerQuickSearchItem).id === 'string'
    );
  } catch {
    // 20261029-chenweihua：本地存储被禁用或数据损坏时按没有方案处理。
    return [];
  }
}

/** 写本地的快速搜索方案 */
export function saveCrmQuickSearch(items: CrmCustomerQuickSearchItem[]): void {
  try {
    window.localStorage.setItem(CRM_CUSTOMER_QUICK_SEARCH_KEY, JSON.stringify(items));
  } catch {
    // 20261029-chenweihua：写不进去（隐私模式 / 配额满）也不能打断用户操作。
  }
}
