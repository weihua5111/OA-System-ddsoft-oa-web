/**
 * 办公域枚举下拉选项
 *
 * 20261026-chenweihua：任务 / 日程 / 工作报告的状态枚举都是多值的，
 * 集中生成一次供筛选下拉与列表标签共用，避免两处 label 不一致。
 */
import {
  CRM_BIZ_TYPE_LABEL,
  CRM_SCHEDULE_STATUS_LABEL,
  CRM_TASK_STATUS_LABEL,
  CRM_TASK_TYPE_LABEL,
  CRM_WORK_REPORT_STATUS_LABEL,
  CRM_WORK_REPORT_TYPE_LABEL
} from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';

export const OFFICE_TASK_TYPE_OPTIONS = buildCrmOptions(CRM_TASK_TYPE_LABEL);

export const OFFICE_TASK_STATUS_OPTIONS = buildCrmOptions(CRM_TASK_STATUS_LABEL);

export const OFFICE_SCHEDULE_STATUS_OPTIONS = buildCrmOptions(CRM_SCHEDULE_STATUS_LABEL);

export const OFFICE_WORK_REPORT_TYPE_OPTIONS = buildCrmOptions(CRM_WORK_REPORT_TYPE_LABEL);

export const OFFICE_WORK_REPORT_STATUS_OPTIONS = buildCrmOptions(CRM_WORK_REPORT_STATUS_LABEL);

/**
 * 批阅状态选项（原型文案）。
 *
 * 20261027-chenweihua：原型《工作报告》的下拉写的是「已批阅 / 未批阅」，
 * 后端枚举是 submitted（已提交）/ read（已阅）—— 语义一致，只是文案不同。
 * 这里只换显示文案，**底层值仍是 submitted / read**，筛选时按底层值下发。
 */
export const OFFICE_WORK_REPORT_APPROVE_STATUS_OPTIONS = [
  { label: '未批阅', value: 'submitted' },
  { label: '已批阅', value: 'read' }
];

/** 任务可关联的业务对象类型（线索 / 客户 / 商机 / 订单） */
export const OFFICE_BIZ_TYPE_OPTIONS = buildCrmOptions(CRM_BIZ_TYPE_LABEL);

/**
 * 20261123-chenweihua：任务四字段下拉选项（原型《新建任务》《写跟进》原文，直接存中文文案）。
 * 只存储与展示，不做定时推送；与订单域 detailModalSpecs 的任务弹窗选项同口径。
 */
export const OFFICE_TASK_PRIORITY_OPTIONS = ['重要', '普通', '重要且紧急'].map(item => ({ label: item, value: item }));

/** 任务提醒时机（原型原文） */
export const OFFICE_TASK_REMIND_TYPE_OPTIONS = ['准时', '提前', '延后'].map(item => ({ label: item, value: item }));

/** 提醒方式（原型原文） */
export const OFFICE_TASK_REMIND_WAY_OPTIONS = ['系统消息', '邮件通知', '短信通知'].map(item => ({
  label: item,
  value: item
}));
