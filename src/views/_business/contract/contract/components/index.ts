/**
 * contract 模块组件导出
 *
 * 导出所有子组件供外部使用
 */

// Dashboard 组件
export { default as StatsCards } from './dashboard/components/StatsCards.vue';
export { default as ContractChart } from './dashboard/components/ContractChart.vue';
export { default as HealthIndicator } from './dashboard/components/HealthIndicator.vue';

// List 组件
export { default as SearchFilters } from './list/components/SearchFilters.vue';
export { default as ContractTable } from './list/components/ContractTable.vue';
export { default as BatchActions } from './list/components/BatchActions.vue';

// Detail 组件
export { default as BasicInfo } from './detail/components/BasicInfo.vue';
export { default as ParticipantList } from './detail/components/ParticipantList.vue';
export { default as PaymentTab } from './detail/components/PaymentTab.vue';
export { default as ContractFiles } from './detail/components/ContractFiles.vue';

// Form 组件
export { default as BasicInfoForm } from './form/components/BasicInfoForm.vue';
export { default as ParticipantForm } from './form/components/ParticipantForm.vue';
export { default as PaymentPlanForm } from './form/components/PaymentPlanForm.vue';
export { default as AttachmentUpload } from './form/components/AttachmentUpload.vue';

// Plan 组件
export { default as PlanList } from './plan/components/PlanList.vue';
export { default as ReminderSettings } from './plan/components/ReminderSettings.vue';
export { default as FollowupRecord } from './plan/components/FollowupRecord.vue';
