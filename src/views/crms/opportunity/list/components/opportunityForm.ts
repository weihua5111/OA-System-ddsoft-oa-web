/**
 * 商机表单的提交契约
 *
 * 20261028-chenweihua：原型的《添加商机》表单里除了商机本身，
 * 还有一段「任务提醒」（勾选「创建跟进任务」后带出跟进人 / 下次跟进 / 提醒方式 / 跟进内容）。
 * 商机表没有「下次跟进」列，这几项落的是**任务**表。
 *
 * <p>任务要挂到商机上就得先有商机 id，而主单是页面负责提交的 ——
 * 所以表单把两样东西一起交出去，由页面先建商机再建任务。
 *
 * <p>类型放独立 .ts：`<script setup>` 里不允许 export。
 */
import type { CrmFollowupTaskDraft } from '@/views/crms/components/followupTask';
import type { CrmOpportunityCmd } from '@/types/api/crms';

export interface OpportunityFormSubmit {
  /** 商机入参 */
  opportunity: CrmOpportunityCmd;
  /** 勾选了「创建跟进任务」时才有 */
  followup: CrmFollowupTaskDraft | null;
}
