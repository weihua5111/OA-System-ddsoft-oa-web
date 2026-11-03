/**
 * 目标达成统计的页签定义
 *
 * 20261028-chenweihua：Axure 原型里的《新增客户》《新增商机》不是两张表单，
 * 而是同一张「目标达成统计」页的两个页签状态（两张截图除高亮页签外完全一致），
 * 所以五个页签共用一套版面：页签行 / 筛选行 / 柱状图 / 汇总导出行 / 明细表。
 *
 * <p>20261028-chenweihua：页签与后端业绩目标指标（fe_crm_target.metric）一一对应 ——
 * 后端 TargetMetricEnum 只有成交金额 / 新增客户 / 新增商机 / 跟进次数四种，
 * 没有「回款金额」。缺口径的页签给空态并写明缺哪个能力，不用别的指标顶替。
 *
 * <p>20261028-chenweihua：列名按开发级功能清单 §15.2「业绩目标完成度」分口径：
 * 金额型页签用「目标金额 / 成交金额 / 回款金额」，数量型页签用「目标数量 / 完成数量」——
 * 在「目标数量」表头下面放金额，看的人只会以为后端算错了。
 */
import type { CrmTargetMetric } from '@/types/api/crms';
import type { TargetValueType } from './targetAggregation';

/** 页签定义 */
export interface TargetTabDef {
  /** 页签 key */
  key: string;
  /** 页签文案（原型原文） */
  label: string;
  /** 后端业绩目标指标；null 表示后端没有这个口径 */
  metric: CrmTargetMetric | null;
  /** 取金额列还是数量列 */
  valueType: TargetValueType;
  /** 目标列名 */
  targetTitle: string;
  /** 完成列名 */
  achievedTitle: string;
  /** 后端缺该口径时的说明（写给用户看） */
  missingNote?: string;
}

/** 页签定义表（顺序与原型页签行一致：成交金额 / 回款金额 / 新增客户 / 新增商机 / 跟进次数） */
export const TARGET_TABS: TargetTabDef[] = [
  {
    key: 'dealAmount',
    label: '成交金额',
    metric: 'amount',
    valueType: 'amount',
    targetTitle: '目标金额',
    achievedTitle: '成交金额'
  },
  {
    key: 'receivedAmount',
    label: '回款金额',
    metric: null,
    valueType: 'amount',
    targetTitle: '目标金额',
    achievedTitle: '回款金额',
    missingNote:
      '后端暂无「回款金额」口径：业绩目标（fe_crm_target）的指标枚举只有成交金额 / 新增客户 / 新增商机 / 跟进次数，' +
      '也没有回款金额目标的录入入口，本页签取不到任何数据。' +
      '后端在营销域补上该指标与目标录入后本页签自动接通（进度总表 §7 后端待办包暂未收录该口径，需新增 BP 项）。'
  },
  {
    key: 'newCustomer',
    label: '新增客户',
    metric: 'customer',
    valueType: 'count',
    targetTitle: '目标数量',
    achievedTitle: '完成数量'
  },
  {
    key: 'newOpportunity',
    label: '新增商机',
    metric: 'opportunity',
    valueType: 'count',
    targetTitle: '目标数量',
    achievedTitle: '完成数量'
  },
  {
    key: 'followupCount',
    label: '跟进次数',
    metric: 'followup',
    valueType: 'count',
    targetTitle: '目标数量',
    achievedTitle: '完成数量'
  }
];

/** 按 key 取页签定义（取不到就是 key 写错了，回落到第一个页签而不是空对象） */
export function getTargetTab(key: string): TargetTabDef {
  return TARGET_TABS.find(tab => tab.key === key) ?? TARGET_TABS[0];
}
