/**
 * 定时提交规则 API
 * @description 流程模型定时提交规则配置的增删改查接口
 */
import { request } from '@/service/request';

// ============================================================
// 类型定义
// ============================================================

/** 定时规则类型 */
export type TimingType = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'monthlyWeek';

/** 单条定时规则 */
export interface TimingRule {
  id: string;
  timingType: TimingType;
  hour: number;
  minute: number;
  weekDays?: number[];
  monthDays?: number[];
  months?: number[];
  yearlyDays?: number[];
  weekNumbers?: number[];
  monthlyWeekDays?: number[];
}

/** 步骤默认值 */
export interface StepDefault {
  stepKey: string;
  stepName: string;
  fields: Record<string, any>;
}

/** 定时提交规则配置请求 */
export interface TimingSubmitRuleRequest {
  definitionId: string;
  /**
   * 流程版本号（必填，>= 1）
   * 2026-10-16：后端已把定时提交定位键改为 (definition_id, proc_version)，
   * 不传会被 @NotNull 校验拦下。
   */
  procVersion: number;
  enabled: number | boolean;
  rules: TimingRule[];
  stepDefaults: StepDefault[];
}

/** 定时提交规则配置响应 */
export interface TimingSubmitRuleResponse {
  id?: string;
  definitionId?: string;
  procVersion?: number;
  enabled?: number | boolean;
  rules?: TimingRule[];
  stepDefaults?: StepDefault[];
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

// ============================================================
// API 函数
// ============================================================

/**
 * 获取定时提交规则配置
 * @param definitionId 流程定义ID
 * @param procVersion 流程版本号（>= 1）
 * @returns 定时提交规则配置
 */
export function fetchTimingSubmitRule(definitionId: string, procVersion: number) {
  return request<TimingSubmitRuleResponse>({
    url: `/workflow/timing-submit-rule/${definitionId}`,
    method: 'get',
    params: { procVersion }
  }).then(res => res?.data ?? null);
}

/**
 * 保存定时提交规则配置
 * @param data 定时提交规则配置请求
 * @returns 保存结果
 */
export function saveTimingSubmitRule(data: TimingSubmitRuleRequest) {
  return request<void>({
    url: '/workflow/timing-submit-rule',
    method: 'post',
    data
  });
}

/**
 * 删除定时提交规则配置
 * @param definitionId 流程定义ID
 * @param procVersion 流程版本号（>= 1，必填）
 * @returns 删除结果
 */
export function deleteTimingSubmitRule(definitionId: string, procVersion: number) {
  return request<void>({
    url: `/workflow/timing-submit-rule/${definitionId}`,
    method: 'delete',
    params: { procVersion }
  });
}

/**
 * 启用/禁用定时提交
 * @param definitionId 流程定义ID
 * @param procVersion 流程版本号（>= 1，必填）
 * @param enabled 是否启用 (0-禁用, 1-启用)
 * @returns 操作结果
 */
export function toggleTimingSubmit(definitionId: string, procVersion: number, enabled: number) {
  return request<void>({
    url: `/workflow/timing-submit-rule/${definitionId}/toggle`,
    method: 'put',
    params: { procVersion, enabled }
  });
}
