/**
 * CRM 报表筛选 → 后端入参映射
 *
 * 20261030-chenweihua：报表页的筛选行是原型上的控件，
 * 而后端通用报表端点只认「人员 / 部门 / 时间区间 / 年份 / 状态 / 来源 / 阶段」这几个入参 ——
 * 这里把控件的值翻译过去，翻译不了的（如产品分类、逾期状态）**如实列进 skipped**，
 * 由页面显示出来，而不是让人以为筛选生效了。
 *
 * 20261030-chenweihua：下拉项的文案是原型的措辞（「已成交」「已驳回」「电话营销」），
 * 与后端枚举的文案（「成交客户」「被驳回」「电话获取」）不完全一致 ——
 * 所以映射表按**筛选位**分开写，不做全局文案反查：
 * 全局反查会把「跟进中」在线索与客户两个域里混成同一个含义。
 */
import type { CrmReportFilterDef } from '@/views/crms/stat/report/registry';

/** 后端通用报表端点认识的入参 */
export interface CrmReportRequestParams {
  /** 归属人 id */
  ownerId?: string | null;
  /** 归属部门 id */
  deptId?: string | null;
  /** 年份 */
  year?: number | null;
  /** 起始日期（含） */
  dateStart?: string | null;
  /** 截止日期（含） */
  dateEnd?: string | null;
  /** 状态 */
  status?: string | null;
  /** 来源 */
  source?: string | null;
  /** 阶段 */
  stage?: string | null;
}

/**
 * 下拉类筛选位能落到哪几个后端入参。
 *
 * 20261030-chenweihua：只列「下拉能翻译」的那三个（status / source / stage）——
 * 人员、部门、年份、日期区间这些是按控件类型直接赋值的，不走这张表。
 * 类型收窄到这三个还有第二个好处：写入 params 时 TS 能算出唯一的目标属性类型，
 * 不用再跟 ownerId / year / dateStart 那些不同类型的属性求交集。
 */
type CrmReportSelectParam = 'status' | 'source' | 'stage';

/** 筛选位文案 → 后端入参名 */
const FILTER_PARAM: Record<string, CrmReportSelectParam> = {
  线索状态: 'status',
  客户状态: 'status',
  审批状态: 'status',
  线索来源: 'source',
  客户来源: 'source',
  商机来源: 'source',
  商机阶段: 'stage'
};

/** 筛选位文案 → 选项文案与后端状态码的对应 */
const FILTER_CODE: Record<string, Record<string, string>> = {
  线索状态: { 新线索: 'new', 跟进中: 'following', 已转客户: 'converted', 无效: 'invalid', 无效线索: 'invalid' },
  客户状态: { 潜在客户: 'potential', 跟进中: 'following', 已成交: 'active', 成交客户: 'active', 已流失: 'lost' },
  审批状态: {
    未提交: 'unsubmitted',
    审批中: 'approving',
    已通过: 'approved',
    被否决: 'rejected',
    已驳回: 'returned',
    被驳回: 'returned'
  },
  线索来源: {
    电话营销: 'phone',
    网络搜索: 'online',
    转介绍: 'referral',
    拜访获取: 'visit',
    电话获取: 'phone',
    线上获取: 'online',
    展会获取: 'exhibition',
    其它: 'other'
  },
  客户来源: {
    电话营销: 'phone',
    网络搜索: 'online',
    转介绍: 'referral',
    拜访获取: 'visit',
    电话获取: 'phone',
    线上获取: 'online',
    展会获取: 'exhibition',
    其它: 'other'
  },
  商机来源: {
    电话营销: 'phone',
    网络搜索: 'online',
    转介绍: 'referral',
    拜访获取: 'visit',
    电话获取: 'phone',
    线上获取: 'online',
    展会获取: 'exhibition',
    其它: 'other'
  },
  商机阶段: {
    初步洽谈: 'initial',
    深入沟通: 'communicate',
    产品报价: 'quote',
    成交商机: 'won',
    流失商机: 'lost'
  }
};

/** 时间戳 → yyyy-MM-dd */
function toDateText(timestamp: number): string {
  const date = new Date(timestamp);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** yyyy-MM → 该月最后一天 */
function lastDayOfMonth(year: number, month: number): string {
  return toDateText(new Date(year, month, 0).getTime());
}

/** 取筛选状态里的当前值 */
function valueOf(state: Record<string, unknown>, key: string): unknown {
  return state[key] ?? null;
}

/**
 * 把筛选状态翻译成后端入参。
 *
 * @param filters 报表的筛选定义
 * @param state 筛选状态（key → 值）
 * @param keyOf 取某个筛选项的状态 key
 * @returns 后端入参与「没能生效的筛选项」清单
 */
export function buildReportParams(
  filters: CrmReportFilterDef[],
  state: Record<string, unknown>,
  keyOf: (filter: CrmReportFilterDef, index: number) => string
): { params: CrmReportRequestParams; skipped: string[] } {
  const params: CrmReportRequestParams = {};
  const skipped: string[] = [];

  filters.forEach((filter, index) => {
    const value = valueOf(state, keyOf(filter, index));
    if (value === null || value === undefined || value === '') return;

    switch (filter.type) {
      case 'user':
        params.ownerId = String(value);
        break;
      case 'dept':
        params.deptId = String(value);
        break;
      case 'year':
        params.year = Number(value);
        break;
      case 'dateRange': {
        const range = value as [number, number];
        params.dateStart = toDateText(range[0]);
        params.dateEnd = toDateText(range[1]);
        break;
      }
      case 'monthRange': {
        const range = value as [number, number];
        const start = new Date(range[0]);
        const end = new Date(range[1]);
        params.dateStart = toDateText(range[0]);
        params.dateEnd = lastDayOfMonth(end.getFullYear(), end.getMonth() + 1);
        if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
          params.dateEnd = lastDayOfMonth(end.getFullYear(), end.getMonth() + 1);
        }
        break;
      }
      case 'period': {
        const [year, month] = String(value).split('-').map(Number);
        if (!year || !month) break;
        params.dateStart = `${year}-${`${month}`.padStart(2, '0')}-01`;
        params.dateEnd = lastDayOfMonth(year, month);
        break;
      }
      case 'select': {
        const paramName = FILTER_PARAM[filter.label];
        if (!paramName) {
          skipped.push(filter.label);
          break;
        }
        const code = FILTER_CODE[filter.label]?.[String(value)];
        if (!code) {
          skipped.push(filter.label);
          break;
        }
        params[paramName] = code;
        break;
      }
      default:
        // 排序与统计粒度是页面侧的行为，不发给后端
        break;
    }
  });

  return { params, skipped };
}
