<script setup lang="ts">
/**
 * 跟进任务卡片（原型《跟进任务》的列表形态）
 *
 * 20261028-chenweihua：原型的跟进任务列表**不是表格，是一张张独立的卡片** ——
 * 卡片之间留白（与《任务管理》那种「一条边框内连续分行」不同），
 * 每张卡片内部是「标题行 + 取值行」两行六格：
 * 开始时间 / 任务标题 / 跟进人员 / 任务状态 / 紧要程度 / 最右一个「详情」按钮。
 *
 * <p>20261123-chenweihua：紧要程度已接真值（fe_crm_task.priority），无值时显示「—」。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmTask } from '@/types/api/crms';

interface Props {
  /** 任务数据 */
  task: CrmTask;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 点「详情」 */
  detail: [task: CrmTask];
}>();

/** 状态点颜色（与办公域其它任务卡片同一套语义色，别各画各的） */
const statusClass = computed(() => {
  switch (props.task.status) {
    case 'finished':
      return 'crm-followup-task-card__dot--success';
    case 'doing':
      return 'crm-followup-task-card__dot--warning';
    case 'timeout':
      return 'crm-followup-task-card__dot--error';
    case 'unfinished':
      return 'crm-followup-task-card__dot--warning';
    default:
      return 'crm-followup-task-card__dot--info';
  }
});

/** 状态文案 */
const statusText = computed(() => crmLabel(CRM_TASK_STATUS_LABEL, props.task.status));
</script>

<template>
  <div class="crm-followup-task-card">
    <div class="crm-followup-task-card__cell">
      <div class="crm-followup-task-card__label">
        <span class="crm-followup-task-card__label-icon">🕐</span>
        开始时间
      </div>
      <div class="crm-followup-task-card__value">{{ formatCrmDateTime(props.task.startTime) }}</div>
    </div>

    <div class="crm-followup-task-card__cell crm-followup-task-card__cell--title">
      <div class="crm-followup-task-card__label">任务标题</div>
      <div class="crm-followup-task-card__value">{{ formatCrmText(props.task.title) }}</div>
    </div>

    <div class="crm-followup-task-card__cell">
      <div class="crm-followup-task-card__label">跟进人员</div>
      <div class="crm-followup-task-card__value">
        <span class="crm-followup-task-card__avatar">👤</span>
        {{ formatCrmText(props.task.ownerName) }}
      </div>
    </div>

    <div class="crm-followup-task-card__cell">
      <div class="crm-followup-task-card__label">任务状态</div>
      <div class="crm-followup-task-card__value">
        <span class="crm-followup-task-card__dot" :class="statusClass" />
        {{ statusText }}
      </div>
    </div>

    <div class="crm-followup-task-card__cell">
      <div class="crm-followup-task-card__label">紧要程度</div>
      <div class="crm-followup-task-card__value">{{ formatCrmText(props.task.priority) }}</div>
    </div>

    <div class="crm-followup-task-card__cell crm-followup-task-card__cell--action">
      <NButton size="small" @click="emit('detail', props.task)">
        <template #icon>
          <span>▶</span>
        </template>
        详情
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.crm-followup-task-card {
  display: grid;
  grid-template-columns: 190px minmax(200px, 1.4fr) 150px 140px 120px 96px;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 4px;
  background: rgb(var(--n-color-modal));
}

.crm-followup-task-card:hover {
  background: rgb(var(--n-color-hover));
}

.crm-followup-task-card__label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  opacity: 0.6;
}

.crm-followup-task-card__label-icon {
  font-size: 12px;
}

.crm-followup-task-card__value {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: 13px;
}

.crm-followup-task-card__avatar {
  font-size: 14px;
}

.crm-followup-task-card__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--n-color-info));
}

.crm-followup-task-card__dot--success {
  background: rgb(var(--n-color-success));
}

.crm-followup-task-card__dot--warning {
  background: rgb(var(--n-color-warning));
}

.crm-followup-task-card__dot--error {
  background: rgb(var(--n-color-error));
}

.crm-followup-task-card__dot--info {
  background: rgb(var(--n-color-info));
}

.crm-followup-task-card__cell--action {
  justify-self: end;
}
</style>
