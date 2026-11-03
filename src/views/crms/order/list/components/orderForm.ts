/**
 * 订单表单的提交契约
 *
 * 20261028-chenweihua：原型《添加订单》有两个按钮（提交审批 / 保存订单），
 * 并且有一段「任务提醒」—— 订单表没有「下次跟进」列，那几项落的是**任务**表。
 *
 * <p>类型放独立 .ts：`<script setup>` 里不允许 export。
 */
import type { CrmFollowupTaskDraft } from '@/views/crms/components/followupTask';
import type { CrmOrderCmd } from '@/types/api/crms';

export interface OrderFormSubmit {
  /** 订单入参 */
  order: CrmOrderCmd;
  /** 勾选了「创建跟进任务」时才有 */
  followup: CrmFollowupTaskDraft | null;
  /** 是否建完单直接提交审批（原型有两个按钮：提交审批 / 保存订单） */
  submitApproval: boolean;
}
